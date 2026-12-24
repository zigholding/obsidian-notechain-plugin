// Run: node scripts/chain-integrity-selftest.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

class TFile {
	constructor(path, parent = null) {
		this.path = path;
		this.name = path.split('/').pop();
		this.basename = this.name.replace(/\.md$/, '');
		this.extension = 'md';
		this.parent = parent;
		this.prev = null;
		this.next = null;
	}
}
class TFolder {
	constructor(path) { this.path = path; this.children = []; }
}
class Notice {}
Object.defineProperty(Array.prototype, 'contains', {
	configurable: true, value: Array.prototype.includes
});
function loadSource(path, modules = {}) {
	const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
	const { code } = transformSync(source, { loader: 'ts', format: 'cjs', target: 'es2018' });
	const module = { exports: {} };
	const require = name => name === 'obsidian' ? { TFile, TFolder, Notice } : (modules[name] || {});
	new Function('require', 'module', 'exports', code)(require, module, module.exports);
	return module.exports;
}
const { NoteChainChainOps } = loadSource('src/NoteChain/chainOps.ts');
const { NoteChainNavigation } = loadSource('src/NoteChain/navigation.ts');
const { File } = loadSource('src/easyapi/file.ts', {
	'../obsidian-app': { uniqueFileLookup: app => app.lookup }
});
function connect(nodes) {
	nodes.forEach((n, i) => {
		n.prev = nodes[i - 1] || null;
		n.next = nodes[i + 1] || null;
	});
}
function chainModel(nodes) {
	const c = new NoteChainChainOps();
	const nav = new NoteChainNavigation();
	for (const method of ['get_chain', 'get_first_note', 'get_last_note', 'get_neighbors']) {
		c[method] = nav[method];
	}
	c.get_prev_note = x => x?.prev ?? null;
	c.get_next_note = x => x?.next ?? null;
	c.chain_set_prev = async (x, p) => { assert(x); x.prev = p; };
	c.chain_set_next = async (x, n) => { assert(x); x.next = n; };
	c.chain_set_prev_next = async (x, p, n) => { assert(x); x.prev = p; x.next = n; };
	c.sort_tfiles_by_chain = xs => xs;
	c.refresh_folder = () => {};
	c.plugin = {
		_suspendChainOnRename: 0,
		editor: { set_frontmatter_align_file: async () => {} },
		settings: { notechain: {} }
	};
	c.app = { fileManager: { renameFile: async (f, p) => {
		const folder = nodes.find(n => n.parent?.path === p.split('/').slice(0,-1).join('/'))?.parent;
		if (!folder || folder.children.some(n => n.path === p)) throw Error('collision');
		f.parent.children = f.parent.children.filter(n => n !== f);
		f.parent = folder; f.path = p; folder.children.push(f);
	}}};
	return c;
}
function assertChain(nodes, expected) {
	const heads = nodes.filter(n => !n.prev);
	assert.equal(heads.length, 1, 'exactly one head');
	let cur = heads[0], result = [], visited = new Set();
	while(cur) {
		assert(!visited.has(cur), 'cycle');
		visited.add(cur); result.push(cur.basename);
		if(cur.next) assert.equal(cur.next.prev, cur, 'reciprocal links');
		cur = cur.next;
	}
	assert.equal(visited.size,nodes.length);
	assert.equal(result.join(''),expected);
}
for (const [op,i,j,expected] of [
	['chain_insert_node_after', 0, 2, 'BCA'],
	['chain_insert_node_before', 2, 0, 'CAB'],
	['chain_insert_node_after', 0, 1, 'BAC'],
	['chain_insert_node_before', 2, 1, 'ACB'],
	['chain_insert_node_as_head', 2, 1, 'CAB'],
	['chain_insert_node_as_tail', 0, 1, 'BCA'],
]) {
	const nodes = ['A','B','C'].map(n => new TFile(n+'.md'));
	connect(nodes);
	const c = chainModel(nodes);
	await c[op](nodes[i],nodes[j]);
	assertChain(nodes,expected);
}
{
	const A = new TFile('A.md'), B = new TFile('B.md');
	const c = chainModel([A,B]);
	assert.equal(c.get_first_note(A),A);
	assert.equal(c.get_last_note(A),A);
	await c.chain_insert_node_as_head(B,A);
	assertChain([A,B],'BA');
	await c.chain_pop_node(B, true);
	assertChain([A],'A');
}
{
	const old = new TFolder('Old'), dst = new TFolder('Dst');
	const A = new TFile('Old/A.md',old), B = new TFile('Old/B.md',old), C = new TFile('Old/C.md',old);
	const D = new TFile('Dst/D.md',dst), dup = new TFile('Dst/B.md',dst);
	old.children = [A,B,C]; dst.children = [D,dup]; connect([A,B,C]);
	const c = chainModel([A,B,C,D,dup]);
	assert.equal(await c.chain_set_next_files([B],D),false);
	assertChain([A,B,C],'ABC');
	assert.equal(D.next,null);
	assert.equal(c.plugin._suspendChainOnRename,0);
	// Moving the tail successfully reconnects both old and new chain.
	assert.equal(await c.chain_set_next_files([C],D),true);
	assertChain([A,B],'AB');
	assertChain([D,C],'DC');
}
{
	const root = new TFile('A.md'), nested = new TFile('Folder/A.md');
	const files = [root,nested];
	const app = {
		lookup: new Map([['a.md',files],['a',files]]),
		vault: { getFileByPath: p => files.find(f => f.path === p) ?? null, getFiles: () => files },
		metadataCache: { getFirstLinkpathDest: p => p.includes('/') ? nested : root }
	};
	const f = new File(app,{});
	assert.equal(f.get_tfile('A.md',false).length,2);
	assert.deepEqual(f.get_tfile('Folder/A.md',false),[nested]);
	assert.equal(f.get_link_of_file(nested),'[[Folder/A]]');
	assert.equal(f.get_tfile(f.get_link_of_file(nested)),nested);
	app.lookup = undefined;
	app.metadataCache.getFirstLinkpathDest = () => null;
	let vaultScans = 0;
	app.vault.getFiles = () => { vaultScans++; return files; };
	const listeners = new Map();
	app.vault.on = (event, callback) => { listeners.set(event, callback); };
	f.registerNameLookup({ registerEvent() {}, register() {} });
	assert.deepEqual(f.get_tfile('A.md', false), [root, nested]);
	assert.equal(f.get_tfile('missing'), null);
	assert.equal(f.get_tfile('missing#heading'), null);
	assert.equal(f.get_link_of_file(nested), '[[Folder/A]]');
	assert.equal(vaultScans, 1);
	const newFile = new TFile('Other/A.md');
	files.push(newFile);
	listeners.get('create')();
	assert.deepEqual(f.get_tfile('A.md', false), [root, nested, newFile]);
	assert.equal(vaultScans, 2);
	Object.assign(newFile, { path: 'Other/B.md', name: 'B.md', basename: 'B' });
	listeners.get('rename')();
	assert.deepEqual(f.get_tfile('A.md', false), [root, nested]);
	assert.deepEqual(f.get_tfile('B.md', false), [newFile]);
	files.pop();
	listeners.get('delete')();
	assert.equal(f.get_tfile('B.md', false), null);
	for (let i = 0; i < 8500; i++) {
		assert.equal(f.get_tfile(`Folder${i}/Folder${i}.md`), null);
	}
	assert.equal(vaultScans, 4);
}
console.log('PASS: chain moves, single-note endpoints, deletion, cross-folder conflict/success and duplicate names');
