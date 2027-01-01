// Run with node tests/explorer-selftest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

class TFile {}
class TFolder { isRoot() { return !this.parent; } }
const mock = {
    TFile, TFolder, vaultBasePath: () => '/vault', asFileExplorerView: v => v,
    isRecord: v => v && typeof v === 'object', uniqueFileLookup: () => undefined,
};
function load(path) {
    const source = readFileSync(new URL('../src/' + path + '.ts', import.meta.url), 'utf8');
    const { code } = transformSync(source, { loader: 'ts', format: 'cjs' });
    const module = {};
    new Function('module', 'require', code)(module, () => mock);
    return module.exports;
}
const { NCFileExplorer } = load('NCFileExplorer');
const { EasyEditorFrontmatter } = load('easyapi/editor/frontmatter');
const editor = new EasyEditorFrontmatter();
const files = new Map();
const fileItems = {};
function add(parent, name, config = {}) {
    const folder = !name.includes('.');
    const path = parent ? (parent.isRoot() ? '' : parent.path + '/') + name : '/';
    const file = Object.assign(folder ? new TFolder() : new TFile(), {
        parent, name, path, children: [], basename: name.split('.')[0],
        extension: name.split('.')[1], fm: { notechain: config },
    });
    parent?.children.push(file);
    files.set(path, file);
    fileItems[path] = {
        file, innerEl: { setText(text) { this.textContent = text; } },
        el: { style: {
            setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; },
        } },
    };
    return file;
}
const root = add(null, '/');
const books = add(root, 'Books');
const parent = add(books, 'Books.md', { display: '<year|?Y$1:0000> <$0>', style: 'red' });
const a = add(books, 'A.md');
const b = add(books, 'B.md', { display: 'fixed' });
const sub = add(books, 'Sub');
const subNote = add(sub, 'Sub.md', { style: 'blue' });
const c = add(sub, 'C.md');
const outside = add(root, 'Other.md');
const app = {
    vault: {
        getFileByPath: path => files.get(path) instanceof TFile ? files.get(path) : null,
        getFiles: () => [...files.values()].filter(f => f instanceof TFile),
    },
    metadataCache: { getFileCache: f => ({ frontmatter: f.fm }), getFirstLinkpathDest: () => null },
    workspace: { getLeavesOfType: () => [{ view: { fileItems } }] },
};
editor.app = app;
editor.ea = { file: { get_tfile: name => files.get(name) } };
const calls = [];
let finish;
const functions = {
    'tp.user.title': async f => { calls.push(f); return '<year|?Y$1:unknown> <$0>'; },
    'tp.user.slow': () => new Promise(resolve => { finish = resolve; }),
    'cJS.Label.name': f => 'custom ' + f.basename,
    'tp.user.color': f => f.fm.done ? { color: 'green' } : null,
};
class TestExplorer extends NCFileExplorer { async register() {} }
const explorer = new TestExplorer({
    app, editor, easyapi: editor.ea, settings: { notechain: {
        field_of_display_text: 'notechain.display', field_of_background_color: 'notechain.style',
    } },
    utils: { get_str_func: async name => functions[name] },
});
const title = f => fileItems[f.path].innerEl.textContent;
const style = f => fileItems[f.path].el.style;
const flush = () => new Promise(resolve => setImmediate(resolve));
async function refresh(file) {
    explorer.refresh_metadata(file);
    await flush();
}
explorer.set_display_text();
await explorer.set_fileitem_style();
assert.equal(title(a), '0000 A');
const original = editor.get_frontmatter_config.bind(editor);
const reads = [];
editor.get_frontmatter_config = (f, key, observe) => { reads.push(f); return original(f, key, observe); };
a.fm.year = 0;
await refresh(a);
assert.equal(title(a), 'Y0 A');
assert.ok(reads.every(f => f === a));
reads.length = 0;
parent.fm.words = 10;
await refresh(parent);
assert.ok(reads.every(f => f === parent || f === books));
parent.fm.notechain.display = 'tp.user.title';
await refresh(parent);
assert.equal(title(c), 'unknown C');
assert.equal(title(b), 'fixed');
assert.ok(!calls.includes(b) && !reads.includes(outside));
const count = calls.filter(f => f === c).length;
reads.length = 0;
parent.fm.notechain.style = 'orange';
await refresh(parent);
assert.equal(style(a).background, 'orange');
assert.equal(style(c).background, 'blue');
assert.ok(!reads.includes(c));
assert.equal(calls.filter(f => f === c).length, count);
delete subNote.fm.notechain.style;
await refresh(subNote);
assert.equal(style(c).background, 'orange');
a.fm.notechain = { display: 'tp.user.slow', style: 'tp.user.color' };
await refresh(a);
a.fm.done = true;
a.fm.notechain.display = 'cJS.Label.name';
await refresh(a);
finish('stale');
await flush();
assert.equal(title(a), 'custom A');
assert.equal(style(a).color, 'green');
a.fm.done = false;
a.fm.notechain.display = 'tp.user.missing';
await refresh(a);
assert.equal(title(a), 'A');
assert.equal(style(a).color, undefined);
delete parent.fm.notechain.display;
await refresh(parent);
assert.equal(title(c), 'C');
console.log('Explorer refresh and function tests passed');

const preset = add(root, 'Preset.md', { display: '◆ <year> <$0>', style: { color: 'blue' } });
const bridge = add(root, 'Bridge.md', { style: 'Preset' });
const { File } = load('easyapi/file');
editor.ea.file = new File(app, editor.ea);
// The generic API must not substitute a referenced note's inherited default.
parent.fm.options = { size: 50 };
outside.fm.options = { size: '[[Books/B|other]]' };
assert.equal(editor.get_frontmatter_config(b, 'options.size'), 50);
assert.equal(editor.get_frontmatter_config(outside, 'options.size'), '[[Books/B|other]]');
for (const value of [false, 0, '', { width: 24 }]) {
    b.fm.options = { size: value };
    assert.deepEqual(editor.get_frontmatter_config(outside, 'options.size'), value);
}
outside.fm.label = 'Preset';
assert.equal(editor.get_frontmatter_config(outside, 'label'), 'Preset');
preset.fm.label = 'borrowed';
assert.equal(editor.get_frontmatter_config(outside, 'label'), 'borrowed');
a.fm.notechain = { display: 'Bridge' };
await refresh(a);
assert.equal(title(a), 'Bridge');
bridge.fm.notechain.display = 'From <$0>';
await refresh(bridge);
assert.equal(title(a), 'From A');
delete bridge.fm.notechain.display;
await refresh(bridge);
assert.equal(title(a), 'Bridge');
a.fm.notechain = { display: '[[Preset|label]]', style: 'Bridge' };
a.fm.year = 2027;
await refresh(a);
assert.equal(title(a), '◆ 2027 A');
assert.equal(style(a).color, 'blue');
reads.length = 0;
preset.fm.words = 99;
await refresh(preset);
assert.ok(!reads.includes(a));
reads.length = 0;
preset.fm.notechain = { display: 'tp.user.title', style: '#123456' };
await refresh(preset);
assert.equal(title(a), 'Y2027 A');
assert.equal(style(a).background, '#123456');
assert.equal(style(a).color, undefined);
assert.ok(!reads.includes(outside));
bridge.fm.notechain.style = '[[Bridge]]';
await refresh(bridge);
assert.equal(style(a).background, undefined);
preset.fm.notechain.display = 'Books/A';
await refresh(preset);
assert.equal(title(a), 'A');
a.fm.notechain = { display: 'literal', style: 'red' };
await refresh(a);
reads.length = 0;
await refresh(preset);
assert.ok(!reads.includes(a));
assert.equal(title(a), 'literal');
assert.equal(style(a).background, 'red');
parent.fm.notechain.style = '[[Preset]]';
await refresh(parent);
assert.equal(style(c).background, '#123456');
preset.fm.notechain.style = { color: 'purple' };
await refresh(preset);
assert.equal(style(c).color, 'purple');
assert.equal(style(a).background, 'red');
delete preset.fm.notechain.style;
await refresh(preset);
assert.equal(style(c).color, undefined);
delete parent.fm.notechain.style;
await refresh(parent);
console.log('Explorer preset tests passed');

const { get_str_func, get_script_func } = load('utils');
globalThis.window = { ea: { app, file: {
    files,
    get_tfile(path) { return this.files.get(path); },
} } };
for (const path of ['ea.file.get_tfile', 'window.ea.file.get_tfile']) {
    const lookup = await get_str_func(path);
    assert.equal(lookup(a.path), a);
}
class Labels {
    prefix = 'book:';
    title(name) { return this.prefix + name; }
}
window.ea.labels = new Labels();
window.ea.root = function () { return this.app; };
Object.defineProperty(window.ea, 'nested', { get() { return { labels: this.labels }; } });
assert.equal((await get_str_func('ea.root'))(), app);
assert.equal((await get_str_func('window.ea.nested.labels.title'))('A'), 'book:A');
for (const name of ['ea.labels.prefix', 'ea.unknown.fn', 'ea..root', 'ea.constructor',
    'ea.labels.__proto__.title', 'ea.toString', 'window.ea.file.']) {
    assert.equal(await get_str_func(name), null);
}
assert.equal(await get_script_func(app, 'ea.root'), null);
assert.equal(await get_script_func(app, 'window.ea.nested.labels.title'), null);
// Exercise both explorer settings through the real resolver, including inherited
// functions whose configuration strings stay unchanged on a local metadata edit.
explorer.plugin.utils.get_str_func = get_str_func;
window.ea.labels.display = function (file) { return this.prefix + '<year|?$1:0000> <$0>'; };
window.ea.labels.color = 'teal';
window.ea.labels.style = async function (file) { return file.fm.done ? { color: this.color } : null; };
parent.fm.notechain = { display: 'ea.labels.display', style: 'window.ea.labels.style' };
await refresh(parent);
assert.equal(title(c), 'book:0000 C');
c.fm.done = true;
c.fm.year = 2026;
await refresh(c);
assert.equal(title(c), 'book:2026 C');
assert.equal(style(c).color, 'teal');
c.fm.notechain = { display: 'window.ea.labels.display', style: 'ea.labels.style' };
c.fm.done = false;
await refresh(c);
assert.equal(title(c), 'book:2026 C');
assert.equal(style(c).color, undefined);
delete window.ea;
assert.equal(await get_str_func('ea.file.get_tfile'), null);
console.log('EasyAPI lookup and method binding tests passed');
