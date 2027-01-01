import { 
	App,TAbstractFile,TFile,TFolder
} from 'obsidian';

import NoteChainPlugin from "./plugin";
import {NoteChain} from "./NoteChain";
import { around } from 'monkey-around';
import {
	appDragManager,
	asFileExplorerView,
	noteChainPlugin,
	type AppDragManager,
	type FileExplorerTreeItem,
	type FileExplorerView,
} from './obsidian-app';
import { isRecord } from './ts-helpers';


const easyApiFunction = /^(?:window\.)?ea(?:\.[\w$]+)+$/
const styleFunction = /^(?:tp|cJS|customJS|customjs|customJs)\./
function isStyleFunction(value: unknown): value is string {
	return typeof value === 'string' && (easyApiFunction.test(value) || styleFunction.test(value))
}

// Index each resolved hop so editing a preset only touches its consumers.
class ConfigReferences {
	private sources = new WeakMap<TAbstractFile, Set<TFile>>()
	private consumers = new WeakMap<TFile, Set<TAbstractFile>>()
	private snapshots = new WeakMap<TFile, string>()

	forget(target: TAbstractFile) {
		const previous = this.sources.get(target)
		if (!previous) return
		for (const source of previous) this.consumers.get(source)?.delete(target)
		this.sources.delete(target)
	}

	add(target: TAbstractFile, source: TFile, value: unknown) {
		const sources = this.sources.get(target) ?? new Set<TFile>()
		sources.add(source)
		this.sources.set(target, sources)
		const consumers = this.consumers.get(source) ?? new Set<TAbstractFile>()
		if (!consumers.size) this.snapshots.set(source, JSON.stringify(value ?? null))
		consumers.add(target)
		this.consumers.set(source, consumers)
	}

	dependents(source: TFile, read: () => unknown, force: boolean) {
		const consumers = this.consumers.get(source)
		if (!consumers?.size) return []
		const snapshot = JSON.stringify(read() ?? null)
		if (!force && this.snapshots.get(source) === snapshot) return []
		this.snapshots.set(source, snapshot)
		// Resolving again mutates the index during iteration.
		return Array.from(consumers)
	}
}

export class NCFileExplorer{
	private displayRefs = new ConfigReferences()
	private styleRefs = new ConfigReferences()
	plugin:NoteChainPlugin;
	app:App;
	chain:NoteChain;
	_FolderDom_: unknown;
	private explorerPatches: Array<() => void> = [];
	private styleKeys = new WeakMap<HTMLElement, string[]>();
	private displayTextCache = new WeakMap<TAbstractFile, { source: string; text: string }>();
	private styleRequests = new WeakMap<TAbstractFile, { source: string }>();
	private folderConfigs = new WeakMap<TFile, { display: string; style: string }>();
	private pendingFunctions = new Map<string, ReturnType<typeof this.plugin.utils.get_str_func>>();

	private resolveFunction(name: string) {
		const pending = this.pendingFunctions.get(name);
		if (pending) return pending;
		const request = this.plugin.utils.get_str_func(name)
			.finally(() => this.pendingFunctions.delete(name));
		this.pendingFunctions.set(name, request);
		return request;
	}

	constructor(plugin:NoteChainPlugin){
		this.plugin = plugin;
		this.chain = plugin.chain;
		this.app = plugin.app;
		void this.register();
	}

	async register(){
		await this.waitForFileExplorer();
		await this.patchFileExplorer();
		try {			
			await this.sort(0,true)
			this.set_display_text()
			await this.set_fileitem_style()
		} catch {
			// file explorer not ready
		}
	}

	async patchFileExplorer() {

		// 目录拖动排序
		let explorerView = this.file_explorer;
		const dragManagerProto = appDragManager(this.plugin.app);
		if (dragManagerProto) {
		this.explorerPatches.push(
			around(Object.getPrototypeOf(dragManagerProto), {
				onDragEnd:(original) => function(this: AppDragManager, ...args: unknown[]) {
					let nc = noteChainPlugin(this.app);
					async function move_file(dragManager: AppDragManager){
						try {
							let hoverEl = dragManager.hoverEl;
							if (hoverEl && (
									(hoverEl.classList.contains("tree-item") && hoverEl.classList.contains("nav-folder")) ||
									(hoverEl.classList.contains("nav-files-container"))
								)
							) {									
								let ghostEl = dragManager.ghostEl;
								if(!ghostEl){return;}

								let x = parseInt(ghostEl.style.left, 10);
								let y = parseInt(ghostEl.style.top, 10);
								let element = document.elementFromPoint(x,y);
								if(!element){return;}
								let path;
								if(element.classList.contains('nav-file-title-content')){
									element = element.closest('.nav-file-title');
									if(!element){return;}
								}
								
								path = element.getAttribute("data-path");
								if (!path) { return; }

								let target = dragManager.app.vault.getAbstractFileByPath(path);
								
								if(!(target instanceof TFile) || target.extension!='md'){
									return;
								}
								let sourceEls = dragManager.sourceEls;

								if(!sourceEls || sourceEls.length==0){return;}
								let tfiles: TFile[];
								if(sourceEls.length==1){
									tfiles = sourceEls.map((x)=>dragManager.app.vault.getAbstractFileByPath(x?.dataset?.path ?? '')).filter((f): f is TFile => f instanceof TFile);
								}else{
									tfiles = nc?.easyapi.file.get_selected_files(false) ?? [];
								}
								window.setTimeout(() => {
									void nc?.chain.chain_set_next_files(tfiles,target,true);
								}, 100);
								
							}
							
						} catch {
							// drag target lookup can fail mid-drop
						}
					}
					if(nc?.settings.notechain.isdraged){
						void move_file(this);
					}
					
					original.call(this,...args);
				},
			})
		);
		}
		
		this.explorerPatches.push(
			around(Object.getPrototypeOf(explorerView), {
				getSortedFolderItems:(original) => function(this: { app: App }, e: TFolder) {
					let plugin = noteChainPlugin(this.app);
					if (plugin) {
						try {
							if (!plugin.settings.notechain.isSortFileExplorer) {
								return original.call(this, e);
							}
							let res = original.call(this, e) as FileExplorerTreeItem[];
							let tfiles = plugin.chain.children[e.path];
							if (tfiles) {
								res = res.sort((a, b) => {
									let ia = tfiles.indexOf(a.file);
									let ib = tfiles.indexOf(b.file);
									if (ia < 0) { ia = tfiles.length; }
									if (ib < 0) { ib = tfiles.length; }
									return ia - ib;
								});
							}
							return res;
						} catch (e) {
							return original.call(this, e);
						}
					} else {
						return original.call(this, e);
					}
				},

				// dragFiles:(original) => function(...args) {
				// 	let nc = this.app.plugins.plugins['note-chain'];
				// 	if(nc.settings.isdraged){

				// 	}else{
				// 		return original.call(this, ...args);
				// 	}
				// }
			})
		);


		// File / folder titles (indent + display field). Collapsed folders
		// create child items only on expand, via getTitle / setCollapsed.
		const plugin = this.plugin;
		const items = Object.values(this.file_explorer?.fileItems ?? {});
		const patchedProtos = new Set<object>();
		const patchGetTitle = (start: object) => {
			let proto: object | null = start;
			while (proto && proto !== Object.prototype) {
				if (patchedProtos.has(proto)) { return; }
				if (Object.prototype.hasOwnProperty.call(proto, 'getTitle')
					&& typeof (proto as FileExplorerTreeItem).getTitle === 'function') {
					patchedProtos.add(proto);
					this.explorerPatches.push(
						around(proto, {
							getTitle: (original: () => string) => function(this: FileExplorerTreeItem) {
								try {
									return plugin.explorer.get_display_text(this.file);
								} catch {
									return original.call(this);
								}
							},
						})
					);
					return;
				}
				proto = Object.getPrototypeOf(proto) as object | null;
			}
		};
		const fileItem = items.find(i => i.file instanceof TFile);
		const folderItem = items.find(i => i.file instanceof TFolder);
		if (fileItem) {
			patchGetTitle(Object.getPrototypeOf(fileItem) as object);
		}
		if (folderItem) {
			patchGetTitle(Object.getPrototypeOf(folderItem) as object);
			let folderProto: object | null = Object.getPrototypeOf(folderItem) as object;
			while (folderProto && folderProto !== Object.prototype) {
				if (Object.prototype.hasOwnProperty.call(folderProto, 'setCollapsed')
					&& typeof (folderProto as FileExplorerTreeItem).setCollapsed === 'function') {
					this.explorerPatches.push(
						around(folderProto, {
							setCollapsed: (original: (...args: unknown[]) => unknown) => function(this: FileExplorerTreeItem, ...args: unknown[]) {
								const result = original.apply(this, args);
								const collapsed = args[0];
								const paint = () => {
									if (this.file instanceof TFolder && collapsed === false) {
										plugin.explorer.paintExpandedFolder(this.file);
									}
								};
								if (result && typeof (result as Promise<unknown>).then === 'function') {
									void (result as Promise<unknown>).then(paint);
								} else {
									window.setTimeout(paint, 0);
								}
								return result;
							},
						})
					);
					break;
				}
				folderProto = Object.getPrototypeOf(folderProto) as object | null;
			}
		}
	}


	private clearItemStyle(item: FileExplorerTreeItem){
		for(const key of this.styleKeys.get(item.el) ?? []){
			item.el.style.removeProperty(key)
		}
		this.styleKeys.delete(item.el)
	}

	unregister(){
		this.invalidate_display_text()
		this.styleRequests = new WeakMap()
		let items = this.file_explorer?.fileItems
		for(let key in items){
			let item = items[key]
			this._set_display_text_(item,this.get_origin_text(item.file))
			this.clearItemStyle(item)
			item.el.style.removeProperty('background')
			item.el.style.removeProperty('border')
		}
		this.explorerPatches.forEach(unpatch => unpatch());
	}

	async waitForFileExplorer() {
		while (!this.file_explorer?.fileItems) {
			await new Promise(resolve => window.setTimeout(resolve, 100)); // 等待100ms再检查
		}
		return this.file_explorer.fileItems
	}

	get file_explorer(): FileExplorerView | undefined {
		let a = this.app.workspace.getLeavesOfType(
			"file-explorer"
		)
		return asFileExplorerView(a[0]?.view);
	}
	
	async sort(nsleep=0,init=false){
		if(this.file_explorer?.sort){
			if(nsleep>0){
				await sleep(nsleep);
			}
			if(init){
				this.plugin.chain.init_children();
			}

			if(Object.keys(this.plugin.chain.children).length==0){
				window.setTimeout(()=>{
					void this.sort(nsleep,true);
				}, 3000);
			}else{
				this.file_explorer.sort();
			}
		}	
	}

	private resolveConfig(target: TAbstractFile, key: string, refs: ConfigReferences): unknown {
		refs.forget(target)
		if (!key) return null
		return this.plugin.editor.get_frontmatter_config(target, key,
			(source, value) => refs.add(target, source, value))
	}

	get_field_of_display_text(tfile:TAbstractFile):string{
		const value = this.resolveConfig(tfile, this.plugin.settings.notechain.field_of_display_text, this.displayRefs)
		return typeof value === 'string' ? value : ''
	}

	forget_config_target(file: TAbstractFile) {
		this.displayRefs.forget(file)
		this.styleRefs.forget(file)
		this.invalidate_display_text(file)
		this.styleRequests.delete(file)
	}

	get_origin_text(tfile:TAbstractFile){
		if(tfile instanceof TFile){
			if(tfile.extension=='md'){
				return tfile.basename
			}else if(tfile.extension=='canvas'){
				return tfile.basename
			}else if(tfile.extension=='base'){
				return tfile.basename
			}else{
				return tfile.name
			}
		}else{
			return tfile.name
		}
	}

	get_item(tfile:TAbstractFile,field:string){
		if(!field){return ''}
		const fields = field.split('|')
		const format = fields[fields.length - 1]?.startsWith('?') ? fields.pop()?.slice(1) : undefined
		let item = ''
		for(let f of fields){
			if(f=='$0'){
				return this.get_origin_text(tfile)
			}
			if(f.startsWith('?')){
				break
			}
			if(tfile instanceof TFile){
				let s = this.plugin.editor.get_frontmatter(tfile,f)
				if(typeof s === 'number'){
					item = `${s}`
					break
				}else if(typeof s === 'string' && s!=''){
					item = s
					break
				}
			}
		}
		if(format === undefined) return item
		// <a|b|c|?Y$1:000> uses the fallback only when no field has a value.
		const separator = format.indexOf(':')
		if(!item) return separator < 0 ? '' : format.slice(separator + 1)
		const template = separator < 0 ? format : format.slice(0, separator)
		return template.replace(/\$1/g, () => item)
	}

	invalidate_display_text(tfile?: TAbstractFile) {
		if (!tfile) {
			this.displayTextCache = new WeakMap();
			return;
		}
		this.displayTextCache.delete(tfile);
	}

	private formatTitle(file: TAbstractFile, template: string) {
		const indent = this.plugin.settings.notechain.field_of_confluence_tab_format
		if (indent) template = `<${indent}>${template || '<$0>'}`
		const origin = this.get_origin_text(file)
		if (!template || template === '$0' || template === '<$0>') return origin
		return template.replace(/<(.+?)?>/g, (_, field: string) => this.get_item(file, field)) || origin
	}

	// Obsidian's getTitle() is synchronous. Keep a usable title while a script runs.
	get_display_text(file: TAbstractFile): string {
		return this.displayTextCache.get(file)?.text ?? this.computeTitle(file)
	}

	private computeTitle(file: TAbstractFile, source = this.get_field_of_display_text(file)) {
		const dynamic = easyApiFunction.test(source)
			|| /^(?:tp\.user\.\w+|(?:cJS|customJS|customjs|customJs)(?:\.\w+)+)$/.test(source)
		const entry = { source, text: dynamic
			? this.displayTextCache.get(file)?.text ?? this.formatTitle(file, '')
			: this.formatTitle(file, source) }
		this.displayTextCache.set(file, entry)
		if (dynamic) {
			void this.resolveFunction(source).then(async fn => {
				if (this.displayTextCache.get(file) !== entry) return
				const value = typeof fn === 'function' ? await fn(file) : null
				return typeof value === 'string' ? value : ''
			}).catch(error => {
				console.warn('NoteChain display function failed', source, error)
				return ''
			}).then(template => {
				if (this.displayTextCache.get(file) !== entry) return
				entry.text = this.formatTitle(file, template ?? '')
				this._set_display_text_(this.file_explorer?.fileItems?.[file.path], entry.text)
			})
		}
		return entry.text
	}

	_set_display_text_(item: FileExplorerTreeItem | undefined, txt: unknown){
		if (item && typeof txt === 'string' && txt && item.innerEl.textContent !== txt) {
			item.innerEl.setText(txt)
		}
	}
	set_display_text(){
		this.displayRefs = new ConfigReferences()
		this.invalidate_display_text()
		let items = this.file_explorer?.fileItems
		for(let key in items){
			let item = items[key]
			if (item.file instanceof TFile && !this.folderConfigs.has(item.file)) this.rememberFolderConfig(item.file)
			let txt = this.get_display_text(item.file)
			this._set_display_text_(item,txt)
		}
	}

	private paintExpandedFolder(folder: TFolder) {
		const items = this.file_explorer?.fileItems
		if (!items) return
		for (const child of folder.children) {
			const item = items[child.path]
			if (!item) continue
			this._set_display_text_(item, this.get_display_text(child))
			if (this.plugin.settings.notechain.field_of_background_color && !this.styleRequests.has(child)) {
				void this.set_fileitem_style_of_file(child)
			}
		}
	}

	/** Re-apply indented/display titles after Files rewrites innerEl (e.g. rename). */
	refresh_display_text(tfile?: TAbstractFile){
		const items = this.file_explorer?.fileItems
		if(!items){ return }
		if(!tfile){
			this.set_display_text()
			return
		}

		const apply = (f: TAbstractFile) => {
			this.invalidate_display_text(f)
			if (items[f.path]) this._set_display_text_(items[f.path], this.get_display_text(f))
		}
		apply(tfile)

		if(tfile instanceof TFile && tfile.extension === 'md'){
			const canvas = items[tfile.path.slice(0, tfile.path.length - 2) + 'canvas']
			if(canvas){
				this.invalidate_display_text(canvas.file)
				this._set_display_text_(canvas, this.get_display_text(canvas.file))
			}
		}

		const folder = tfile instanceof TFolder ? tfile : (
			tfile instanceof TFile && tfile.parent && tfile.basename === tfile.parent.name
				? tfile.parent
				: null
		)
		if(!folder){ return }
		if (folder !== tfile) apply(folder)
		const visit = (dir: TFolder) => {
			for (const child of dir.children) {
				if (child !== tfile) apply(child)
				if (child instanceof TFolder) visit(child)
			}
		}
		visit(folder)
	}

	private rememberFolderConfig(file: TAbstractFile) {
		if (!(file instanceof TFile) || file.extension !== 'md' || !file.parent) return
		const folder = file.parent
		if (file.basename !== (folder.isRoot() ? this.plugin.editor.get_vault_name() : folder.name)) return
		const nc = this.plugin.settings.notechain
		const read = (key: string) => key ? this.plugin.editor.get_frontmatter(file, key) : null
		const current = {
			display: JSON.stringify([nc.field_of_display_text, read(nc.field_of_display_text)]),
			style: JSON.stringify([nc.field_of_background_color, read(nc.field_of_background_color)]),
		}
		const previous = this.folderConfigs.get(file)
		this.folderConfigs.set(file, current)
		return {
			folder,
			display: previous?.display !== current.display,
			style: previous?.style !== current.style,
		}
	}

	// Only configuration changes propagate. A child's own properties are local,
	// even when its template or function comes from a parent folder.
	refresh_metadata(file: TFile, referencesOnly = false) {
		const items = this.file_explorer?.fileItems
		const nc = this.plugin.settings.notechain
		const update = (target: TAbstractFile, display: boolean, style: boolean, local: boolean) => {
			const item = items?.[target.path]
			if (display) {
				if (!item) this.invalidate_display_text(target)
				else {
					const source = this.get_field_of_display_text(target)
					if (local || source !== this.displayTextCache.get(target)?.source) {
						this._set_display_text_(item, this.computeTitle(target, source))
					}
				}
			}
			if (style && !item) this.styleRequests.delete(target)
			if (style && item) {
				const config = this.styleConfig(target)
				if ((local && isStyleFunction(config))
					|| JSON.stringify(config) !== this.styleRequests.get(target)?.source) {
					void this.set_fileitem_style_of_file(target, config)
				}
			}
		}
		const display = !!(nc.field_of_display_text || nc.field_of_confluence_tab_format)
		const style = !!nc.field_of_background_color
		const refreshRefs = (refs: ConfigReferences, key: string, title: boolean) => {
			if (!key) return
			const read = () => this.plugin.editor.get_frontmatter(file, key)
			for (const target of refs.dependents(file, read, referencesOnly)) {
				update(target, title, !title, false)
			}
		}
		refreshRefs(this.displayRefs, nc.field_of_display_text, true)
		refreshRefs(this.styleRefs, nc.field_of_background_color, false)
		if (referencesOnly) return
		const change = this.rememberFolderConfig(file)
		update(file, display, style, true)
		const canvas = items?.[file.path.replace(/\.md$/, '.canvas')]?.file
		if (canvas && canvas !== file) update(canvas, display, style, true)
		if (!change) return
		if (!change.folder.isRoot()) update(change.folder, display, style, true)
		const visit = (folder: TFolder, titles: boolean, styles: boolean) => {
			if (!titles && !styles) return
			for (const child of folder.children) {
				if (child === file || child === canvas) continue
				update(child, titles, styles, false)
				if (child instanceof TFolder) {
					const note = this.app.vault.getFileByPath(`${child.path}/${child.name}.md`)
					const inherits = (key: string) => !note || this.plugin.editor.get_frontmatter(note, key) == null
					visit(child, titles && inherits(nc.field_of_display_text),
						styles && inherits(nc.field_of_background_color))
				}
			}
		}
		visit(change.folder, !!nc.field_of_display_text && change.display, style && change.style)
	}

	private styleConfig(file: TAbstractFile) {
		return this.resolveConfig(file, this.plugin.settings.notechain.field_of_background_color, this.styleRefs)
	}

	async get_fileitem_style(file: TAbstractFile, config = this.styleConfig(file)) {
		if (isStyleFunction(config)) {
			return await this.resolveFunction(config) ?? null
		}
		return config
	}

	async set_fileitem_style(){
		this.styleRefs = new ConfigReferences()
		const items = this.file_explorer?.fileItems
		for (const key in items) {
			await this.set_fileitem_style_of_file(items[key].file)
		}
	}

	async set_fileitem_style_of_file(tfile:TAbstractFile, config = this.styleConfig(tfile)){
		const request = { source: JSON.stringify(config) }
		this.styleRequests.set(tfile, request)
		let style: unknown
		try {
			style = await this.get_fileitem_style(tfile, config)
			if (this.styleRequests.get(tfile) !== request) return
			if (typeof style === 'function') style = await style(tfile)
		} catch (error) {
			console.warn('NoteChain style function failed', tfile.path, error)
			style = null
		}
		if (this.styleRequests.get(tfile) !== request) return
		const item = this.file_explorer?.fileItems?.[tfile.path]
		if(item){
			this.clearItemStyle(item)
			if(!style){
				item.el.style.removeProperty('background')
				item.el.style.removeProperty('border')
			}else if (typeof(style)=='string'){
				this.styleKeys.set(item.el, ['background'])
				item.el.style.background = style
			}else if(isRecord(style)){
				this.styleKeys.set(item.el, Object.keys(style))
				for(const k of Object.keys(style)){
					item.el.style.setProperty(k, String(style[k] ?? ''))
				}
			}else if(typeof(style)=='function'){
				await (style as (file: TAbstractFile) => Promise<unknown>)(tfile)
			}
		}
	}
}
