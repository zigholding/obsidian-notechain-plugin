// Regression tests for actual EasyEditor metadata methods with mocked Obsidian.
// Run: node scripts/frontmatter-selftest.mjs
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const result = await build({
    stdin: {
        contents: `
            import { EasyEditorFrontmatter } from './src/easyapi/editor/frontmatter';
            import { EasyEditorObjPath } from './src/easyapi/editor/objPath';
            export { EasyEditorFrontmatter, EasyEditorObjPath };
            export { TFile } from 'obsidian';
        `,
        resolveDir: fileURLToPath(root),
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    plugins: [{
        name: 'obsidian-mock',
        setup(builder) {
            builder.onResolve({ filter: /^obsidian$/ }, () => ({ path: 'obsidian', namespace: 'mock' }));
            builder.onResolve({ filter: /obsidian-app$/ }, () => ({ path: 'app', namespace: 'mock' }));
            builder.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
                contents: path === 'obsidian'
                    ? 'export class TAbstractFile {} export class TFile extends TAbstractFile { constructor(path) { super(); this.path = path; } } export class TFolder extends TAbstractFile {}'
                    : 'export const vaultBasePath = () => "/vault";',
            }));
        },
    }],
});
const { EasyEditorFrontmatter, EasyEditorObjPath, TFile } =
    await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));

globalThis.window = globalThis;
function createEditor(initial, publish = true) {
    const file = new TFile('test.md');
    let disk = structuredClone(initial);
    let cache = structuredClone(initial);
    const listeners = new Set();
    let writes = 0;
    const editor = new EasyEditorFrontmatter();
    for (const method of ['set_obj_value', 'get_obj_value']) {
        editor[method] = EasyEditorObjPath.prototype[method];
    }
    editor.nretry = 10;
    editor.app = {
        metadataCache: {
            getFileCache: () => ({ frontmatter: cache }),
            on: (event, listener) => { listeners.add(listener); return listener; },
            offref: (listener) => listeners.delete(listener),
        },
        fileManager: {
            async processFrontMatter(tfile, update) {
                assert.equal(tfile, file);
                writes++;
                update(disk);
                if (publish) setTimeout(() => {
                    cache = structuredClone(disk);
                    for (const listener of listeners) listener(file);
                }, 5);
            },
        },
    };
    return { editor, file, disk: () => disk, writes: () => writes, listenerCount: () => listeners.size };
}

{
    const t = createEditor({ notechain: { level: 2 }, items: [1, 2], count: 1 });
    assert.equal(t.editor.check_frontmatter(t.file, { 'notechain.level': 2, items: [1, 2] }), true);
    assert.equal(t.editor.check_frontmatter(t.file, { count: '1' }), false);
    assert.equal(await t.editor.set_frontmatter(t.file, 'notechain.level', 2), true);
    assert.equal(t.writes(), 0);
    assert.equal(await t.editor.set_frontmatter(t.file, 'notechain.level', 3), true);
    assert.equal(t.writes(), 1);
    assert.equal(t.listenerCount(), 0);
}
{
    const t = createEditor({ items: [{ name: 'keep', status: 'old' }] });
    assert.equal(await t.editor.set_frontmatter(t.file, 'items[0].status', 'new'), true);
    assert.deepEqual(t.disk(), { items: [{ name: 'keep', status: 'new' }] });
    assert.equal(await t.editor.set_frontmatter(t.file, 'items[-1].status', 'first'), true);
    assert.deepEqual(t.disk().items, [{ status: 'first' }, { name: 'keep', status: 'new' }]);
    assert.equal(await t.editor.set_frontmatter(t.file, 'items[-1]', '$DELETE'), true);
    assert.deepEqual(t.disk().items, [{ status: 'first' }]);
    assert.equal(await t.editor.set_frontmatter(t.file, 'items[0].status', '$DELETE'), true);
    assert.deepEqual(t.disk().items, [{}]);
    assert.equal(t.writes(), 4);
}
{
    const t = createEditor({ items: ['a'] }, false);
    assert.equal(await t.editor.set_frontmatter(t.file, 'items[-1]', 'b', 2), false);
    assert.equal(t.writes(), 1, 'cache timeout must not replay non-idempotent operations');
    assert.deepEqual(t.disk().items, ['b', 'a']);
    assert.equal(t.listenerCount(), 0);
}
{
    const t = createEditor({ a: null, b: { x: 1 } });
    assert.equal(await t.editor.set_multi_frontmatter(t.file, { 'a.x': 1, b: '$DELETE' }), true);
    assert.deepEqual(t.disk(), { a: { x: 1 } });
    assert.equal(t.writes(), 1);
}
console.log('frontmatter selftest: passed');
