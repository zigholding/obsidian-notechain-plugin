


import { App, TFile, TFolder, TAbstractFile, Notice, type Plugin } from 'obsidian';
import { CardNavigatorOptions, type CardItem } from './gui/inputCardSuggester'

import { EasyAPI } from 'src/easyapi/easyapi'
import { encodeOctets } from './octetText'
import { getBacklinksForFile, obsidianApp, uniqueFileLookup, vaultAllFolders, vaultBasePath, vaultConfig } from '../obsidian-app'

export class File {
	app: App;
	ea: EasyAPI;
	private nameLookup?: Map<string, TFile[]>;
	private cacheNameLookup = false;

	constructor(app: App, ea: EasyAPI) {
		this.app = app;
		this.ea = ea;
	}

	registerNameLookup(plugin: Plugin) {
		this.cacheNameLookup = true;
		const invalidate = () => { this.nameLookup = undefined; };
		plugin.registerEvent(this.app.vault.on('create', invalidate));
		plugin.registerEvent(this.app.vault.on('delete', invalidate));
		plugin.registerEvent(this.app.vault.on('rename', invalidate));
		plugin.register(() => {
			this.cacheNameLookup = false;
			invalidate();
		});
	}

	private getNameLookup(): Map<string, TFile[]> {
		if (this.nameLookup) { return this.nameLookup; }
		const lookup = new Map<string, TFile[]>();
		for (const file of this.app.vault.getFiles()) {
			const name = file.name.toLowerCase();
			const basename = file.basename.toLowerCase();
			for (const key of name === basename ? [name] : [name, basename]) {
				const files = lookup.get(key) ?? [];
				files.push(file);
				lookup.set(key, files);
			}
		}
		this.nameLookup = lookup;
		return lookup;
	}

	get ROOT(){
        return vaultBasePath(this.app).replace(/\\/g,'/');
    }

	get ATTACHMENTS(){
		let apath = vaultConfig(this.app)?.attachmentFolderPath || '/';
		if(apath=='/'){
			return this.ROOT;
		}else{
			return this.ROOT+'/'+apath;
		}
	}

	get CONFIG(){
		return this.ROOT+'/'+this.app.vault.configDir;
    }

	get PLUGINS(){
		return this.CONFIG+'/plugins';
	}

	get SNIPPETS(){
		return this.PLUGINS+'/snippets';
	}

	get THEMES(){
		return this.PLUGINS+'/themes';
	}

	get NOTE_CHAIN(){
		return this.plugin_dir('note-chain');
	}

	get OLDBUDDY(){
		return this.NOTE_CHAIN+'/oldbuddy-data';
	}

	plugin_dir(id:string){
		let pid = obsidianApp(this.app).plugins?.plugins[id];
		if(pid){
			return this.ROOT+'/'+pid.manifest.dir;
		}
		return null;
	}

	get_last_activate_file(only_md = true, skip_conote = true) {
		return this.ea.nc?.chain?.get_last_activate_file(only_md, skip_conote);
	}

	get_last_daily_note(){
		return this.ea.nc?.chain?.get_last_daily_note();
	}

	get_tfile(path: string | TFile | null, only_first?: true): TFile | null;
	get_tfile(path: string | TFile | null, only_first: false): TFile[] | null;
	get_tfile(path: string | TFile | null, only_first = true): TFile | TFile[] | null {
		try {
			if (!path) {
				return null;
			}
			if (path instanceof TFile) {
				return only_first ? path : [path];
			}
			let link = path.replace(/^!?\[\[/, '').replace(/\]\]\s*$/, '');
			const pipe = link.indexOf('|');
			if (pipe >= 0) {
				link = link.slice(0, pipe);
			}
			link = link.trim();
			if (!link) {
				return null;
			}

			const fallback = this.cacheNameLookup ? () => this.getNameLookup() : undefined;
			const namedWithHash = lookupFileNameContainingHash(this.app, link, only_first, fallback);
			if (namedWithHash) {
				return namedWithHash;
			}

			const hash = link.indexOf('#');
			if (hash >= 0) {
				link = link.slice(0, hash).trim();
				if (!link) {
					return null;
				}
			}

			const normalized = link.replace(/\\/g, '/');
			const hasDir = normalized.includes('/');

			const byExactPath = this.app.vault.getFileByPath(normalized);
			if (byExactPath && (only_first || hasDir)) {
				return only_first ? byExactPath : [byExactPath];
			}
			if (!/\.[A-Za-z0-9]+$/.test(normalized)) {
				const withMd = this.app.vault.getFileByPath(normalized + '.md');
				if (withMd && (only_first || hasDir)) {
					return only_first ? withMd : [withMd];
				}
			}

			const dest = this.app.metadataCache.getFirstLinkpathDest(normalized, '');
			if (hasDir) {
				if (dest && filePathCoversLink(dest.path, normalized)) {
					return only_first ? dest : [dest];
				}
				const pathMatches = (filesNamedLike(this.app, normalized, fallback) ?? [])
					.filter((x) => filePathCoversLink(x.path, normalized));
				if (pathMatches.length > 0) {
					return only_first ? pathMatches[0] : pathMatches;
				}
				return null;
			}
			if (dest && only_first) {
				return dest;
			}

			const base = normalized;
			const tfiles = filesNamedLike(this.app, base, fallback);
			if (!tfiles || tfiles.length === 0) {
				return dest ? (only_first ? dest : [dest]) : null;
			}

			let ctfiles = tfiles.filter((x: TFile) => x.name == base || x.name == base + '.md' || x.basename == base)
			if (ctfiles.length > 0) {
				if (only_first) {
					return ctfiles[0]
				} else {
					return ctfiles
				}
			}

			if (tfiles.length > 0) {
				if (only_first) {
					return dest ?? tfiles[0]
				} else {
					return tfiles
				}
			}
			return dest ? (only_first ? dest : [dest]) : null;
		} catch {
			return null
		}
	}

	/** `fromSource`：相对嵌入时当前笔记的 `path`，供 `getFirstLinkpathDest`。 */
	async read_tfile(path: string | TFile) {
		if (path instanceof TFile) {
			return await this.app.vault.cachedRead(path);
		}
	
		let tfile = this.get_tfile(path);
		
		if (!tfile) {
			return path;
		}
		
		let heading: string | null = null;
		let block_id: string | null = null;
		if (typeof path === 'string') {
			const wi = path.match(/^!?\[\[([^\]]+)\]\]$/);
			if (wi) {
				const core = wi[1].split('|')[0].trim();
				const hashIdx = core.indexOf('#');
				// Obsidian：`[[页#^块id]]` 为块嵌入，不是标题「^块id」
				if (hashIdx !== -1 && core.slice(hashIdx, hashIdx + 2) === '#^') {
					block_id = core.slice(hashIdx + 2);
				} else if (hashIdx !== -1) {
					heading = core.slice(hashIdx + 1);
				} else {
					const caretIdx = core.indexOf('^');
					if (caretIdx !== -1) {
						block_id = core.slice(caretIdx + 1);
					}
				}
			}
		}
		if (block_id) {
			let ctx = await this.app.vault.cachedRead(tfile);
			let mcache = this.app.metadataCache.getFileCache(tfile);
			if (mcache?.blocks) {
				let block_obj = mcache.sections?.find(x=>x.id==block_id);
				if (block_obj) {
					
					let x= ctx.slice(block_obj.position.start.offset, block_obj.position.end.offset);
					if(x.endsWith(block_id)){
						x = x.slice(0,-1-block_id.length)
					}
					return x
				}
			}
			return path;
		}
		if (heading) {
			let res = await this.ea.editor.get_heading_section(tfile, heading);
			if (res) {
				return res;
			}
			return path;
		}
		let ctx = await this.app.vault.cachedRead(tfile);
		return ctx;
	}

	/** `cachedRead` 后展开 `![[…]]`，嵌入内容由 {@link EasyAPI.file.read_tfile} 负责（含 `#` / `^`），再统一去 YAML。 */
    async read_tfile_with_embeds(tfile: TFile|string, maxDepth = 10): Promise<string> {
        const raw = await this.read_tfile(tfile);
        return this.ea.editor.expand_wiki_embeds_in_string(raw, maxDepth, new Set());
    }

	async write_tfile(file: TFile|string, content: string) {
		let tfile = this.get_tfile(file);

		if(!tfile && typeof file === 'string'){
			tfile = await this.app.vault.create(file,content);
			return tfile;
		}

		if(!tfile){
			return null;
		}

		if(tfile instanceof TFile){
			await this.app.vault.modify(tfile, content);
			return tfile;
		}
	}

	get_tfiles(path:string|TFile|null):Array<TFile>{
		let tfiles = this.get_tfile(path,false);
		if(tfiles instanceof TFile){
			return [tfiles];
		}
		if(tfiles instanceof Array){
			return tfiles;
		}
		const regex = /\[\[(.*?)\]\]/g;
		const matches = typeof path === 'string' ? path.match(regex):[];
		if(matches){
			let tfiles: Array<TFile> = [];
			for (const match of matches) {
				let tfile = this.get_tfile(match,false);
				if(tfile instanceof TFile){
					tfiles.push(tfile);
				}else if(Array.isArray(tfile)){
					tfiles.push(...tfile);
				}
			}
			if(tfiles.length > 0){
				return tfiles;
			}
		}		
		return []

	}

	get_all_tfiles() {
		let files = this.app.vault.getMarkdownFiles();
		return files;
	}
	
	get_daily_edited_tfiles(day: string | TFile | null = null) {
		return this.ea.nc?.wordcount?.get_daily_edited_tfiles(day);
	}

	get_tfiles_of_folder(tfolder: TFolder | null, n = 0): TFile[] {
		if (!tfolder) { return []; }
		let notes: TFile[] = [];
		for (let c of tfolder.children) {
			if (c instanceof TFile && c.extension === 'md') {
				notes.push(c);
			} else if (c instanceof TFolder && n != 0) {
				let tmp = this.get_tfiles_of_folder(c, n - 1);
				for (let x of tmp) {
					notes.push(x);
				}
			}
		}
		return notes;
	}

	get_brothers(tfile = this.ea.cfile) {
		if (tfile && tfile.parent) {
			return this.get_tfiles_of_folder(tfile.parent, 0);
		} else {
			return [];
		}

	}

	get_uncles(tfile: TFile) {
		if (tfile && tfile.parent && tfile.parent.parent) {
			let folder = tfile.parent.parent;
			return folder.children.filter(
				(x: TAbstractFile) => x instanceof TFile
			)
		}
		return []
	}

	get_link_of_file(tfile: TFile) {
		if (!tfile) { return null }
		const tfiles = this.get_tfile(tfile.name, false);
		if (tfiles && tfiles.length > 1) {
			if (tfile.extension == 'md') {
				return `[[${tfile.path.slice(0, tfile.path.length - tfile.extension.length - 1)}]]`;
			} else {
				return `[[${tfile.path}]]`;
			}
		} else {
			if (tfile.extension == 'md') {
				return `[[${tfile.basename}]]`;
			} else {
				return `[[${tfile.name}]]`;
			}
		}
	}

	

	generate_structure(tfolder: TFolder, depth = 0, isRoot = true, only_folder = false, only_md = true) {
		let structure = '';
		const indentUnit = '    '; // 关键修改点：每层缩进 4 空格
		const verticalLine = '│   '; // 垂直连接线密度增强
		const indent = verticalLine.repeat(Math.max(depth - 1, 0)) + indentUnit.repeat(depth > 0 ? 1 : 0);
		const children = tfolder.children || [];

		// 显示根目录名称
		if (isRoot) {
			structure += `${tfolder.name}/\n`;
			isRoot = false;
		}

		children.forEach((child, index) => {
			const isLast = index === children.length - 1;
			const prefix = isLast ? '└── ' : '├── '; // 统一符号风格

			if (child instanceof TFolder) {
				// 目录节点：增加垂直连接线密度
				structure += `${indent}${prefix}${child.name}/\n`;
				structure += this.generate_structure(child, depth + 1, isRoot, only_folder, only_md);
			} else if (!only_folder) {
				// 文件节点：对齐符号与目录
				if (only_md && (!(child instanceof TFile) || child.extension != 'md')) { return }
				structure += `${indent}${prefix}${child.name}\n`;
			}
		});
		return structure;
	}

	get_tags(tfile: TFile) {
		if (!tfile) { return [] }
		let mcache = this.app.metadataCache.getFileCache(tfile);
		let tags: Array<string> = []
		if (mcache?.tags) {
			for (let curr of mcache.tags) {
				if (!tags.contains(curr.tag)) {
					tags.push(curr.tag)
				}
			}
		}
		if (mcache?.frontmatter?.tags) {
			if (Array.isArray(mcache.frontmatter.tags)) {
				for (let curr of mcache.frontmatter.tags) {
					let tag = '#' + curr;
					if (!tags.contains(tag)) {
						tags.push(tag)
					}
				}
			} else if (typeof mcache.frontmatter.tags === 'string') {
				let tag = `#` + mcache.frontmatter.tags
				if (!tags.contains(tag)) {
					tags.push(tag)
				}
			}

		}
		return tags
	}

	get_inlinks(tfile = this.ea.cfile, only_md = true): Array<TFile> {
		if (tfile == null) { return []; }
		let res: Array<TFile> = []

		if (!(tfile instanceof TFile)) { return []; }
		let inlinks = getBacklinksForFile(this.app, tfile);
		if (!inlinks?.data) { return []; }
		for (let [k] of inlinks.data) {
			let curr = this.app.vault.getFileByPath(k);
			if (curr) {
				res.push(curr)
			}
		}
		return res;
	}

	get_outlinks(tfile = this.ea.cfile, only_md = true): Array<TFile> {
		if (tfile == null) { return []; }

		let mcache = this.app.metadataCache.getFileCache(tfile);
		if (!mcache) { return []; }

		let res: Array<TFile> = [];
		if (mcache.links) {
			for (let link of mcache.links) {
				let tfile = this.get_tfile(link.link);
				if (tfile && !res.contains(tfile) && !(only_md && tfile.extension != 'md')) {
					res.push(tfile);
				}
			}
		}
		if (mcache.frontmatterLinks) {
			for (let link of mcache.frontmatterLinks) {
				let tfile = this.get_tfile(link.link);
				if (tfile && !res.contains(tfile) && !(only_md && tfile.extension != 'md')) {
					res.push(tfile);
				}
			}
		}
		if (mcache.embeds) {
			for (let link of mcache.embeds) {
				let tfile = this.get_tfile(link.link);
				if (only_md && tfile && tfile.extension != 'md') { continue; }
				if (tfile && !res.contains(tfile)) {
					res.push(tfile);
				}
			}
		}
		return res;
	}

	get_links(tfile = this.ea.cfile, only_md = true): TFile[] {
		let inlinks = this.get_inlinks(tfile, only_md);
		let outlinks = this.get_outlinks(tfile, only_md);
		for (let link of inlinks) {
			if (!outlinks.contains(link)) {
				outlinks.push(link)
			}
		}
		return outlinks;
	}

	get_group_inlinks(tfiles: Array<TFile>, level = 1) {
		let items = tfiles.map((x: TFile) => x);
		while (level != 0) {
			let curr = items.map((x: TFile) => x);
			for (let c of curr) {
				let links = this.get_inlinks(c, true);
				for (let link of links) {
					if (!items.contains(link)) {
						items.push(link)
					}
				}
			}
			if (curr.length == items.length) {
				break;
			}
			level = level - 1;
		}
		return items;
	}

	get_group_outlinks(tfiles: Array<TFile>, level = 1) {
		let items = tfiles.map((x: TFile) => x);
		while (level != 0) {
			let curr = items.map((x: TFile) => x);
			for (let c of curr) {
				let links = this.get_outlinks(c, true);
				for (let link of links) {
					if (!items.contains(link)) {
						items.push(link)
					}
				}
			}
			if (curr.length == items.length) {
				break;
			}
			level = level - 1;
		}
		return items;
	}


	get_group_links(tfiles: Array<TFile>, level = 1) {
		let items = tfiles.map((x: TFile) => x);
		while (level != 0) {
			let curr = items.map((x: TFile) => x);
			for (let c of curr) {
				let links = this.get_links(c, true);
				for (let link of links) {
					if (!items.contains(link)) {
						items.push(link)
					}
				}
			}
			if (curr.length == items.length) {
				break;
			}
			level = level - 1;
		}
		return items;
	}

	get_all_folders() {
		let folders = vaultAllFolders(this.app);
		let folder = this.app.vault.getFolderByPath('/');
		if (folder && !folders.contains(folder)) {
			folders.push(folder);
		}
		return folders;
	}

	get_tfolders(name: string|TFolder|null,only_first = false) :TFolder|TFolder[]|null{
		if(name instanceof TFolder){
			if(only_first){
				return name;
			}
			return [name];
		}
		if(name==null){
			return null;
		}
		let folder = this.app.vault.getFolderByPath(name);
		if (folder) {
			if(only_first){
				return folder;
			}
			return [folder];
		}
		let items =  this.get_all_folders().filter((x: TFolder) => x.name == name);
		if(only_first){
			return items[0];
		}
		return items;
	}

	get_all_tfiles_tags(tags: string | Array<string>) {
		if (!Array.isArray(tags)) {
			tags = [tags]
		}

		tags = tags.map(x => {
			if (x.startsWith('#')) {
				return x;
			} else {
				return '#' + x;
			}
		})

		let tfiles = this.get_all_tfiles().filter(x => {
			let ttags = this.get_tags(x);
			for (let tag of tags) {
				if (ttags.contains(tag)) {
					return true;
				}
			}
		})
		return tfiles;
	}

	get_group(group: string) {
		let tfiles: Array<TFile> = [];
		let tags = this.get_all_tfiles_tags(group);
		for (let f of tags) {
			if (!tfiles.contains(f)) {
				tfiles.push(f);
			}
		}

		let folders = this.get_tfolders(group) as TFolder[];
		for (let folder of folders) {
			let xfiles = this.get_tfiles_of_folder(folder, -1);
			for (let f of xfiles) {
				if (!tfiles.contains(f)) {
					tfiles.push(f);
				}
			}
		}

		let tfile = this.get_tfile(group);
		if (tfile) {
			let xfiles = this.get_links(tfile, true);
			for (let f of xfiles) {
				if (!tfiles.contains(f)) {
					tfiles.push(f);
				}
			}
		}
		return tfiles;
	}

	get_selected_files(current_if_no_selected = true, only_md = true): TFile[] {
		let selector = document.querySelectorAll(
			".tree-item-self.is-selected"
		);
		let items = Object.values(selector).map((x) => (x as HTMLElement).dataset?.path);
		let tfiles = items.map(
			(x) => this.get_tfile(x ?? null)).filter((x): x is TFile => x instanceof TFile && (only_md ? x.extension == "md" : true)
			)
		if (tfiles.length > 0) {
			return tfiles
		}
		const active = this.app.workspace.getActiveFile();
		if (current_if_no_selected && active) {
			return [active]
		}
		return []
	}

	async read_binary_to_base64(tfile: TFile) {
		const file = this.get_tfile(tfile)
		if (!file) { return null }
		let buffer = await this.app.vault.readBinary(file)
		let text = encodeOctets(buffer);
		let bs64 = `data:image/png;base64,${text}`;
		return bs64
	}

	async select_tfile_cards(tfiles: TFile[], options: CardNavigatorOptions = {}) {
		if (!tfiles || tfiles.length === 0) {
			return null;
		}

		let data = tfiles.map(file => ({
			name: file.basename,
			detail: file.path,
			image: ((): CardItem['image'] => {
				const cover = this.ea.editor.get_frontmatter(file, 'cover');
				return typeof cover === 'string' ? cover : 'file';
			})(),
			file: file, // 👈 自定义挂载，方便后面用
			async action(_item: CardItem): Promise<void> {
			}
		}))

		// 4️⃣ 打开卡片选择器
		let result = await this.ea.dialog_cards(data, options);

		// 5️⃣ 返回选中的 TFile
		return result?.file || null;
	}

	/** 卡片导航选择：先将 `tfiles` 按父文件夹分组，再打开卡片选择器。 */
	async select_tfile_cards_by_folder(tfiles: TFile[], options: CardNavigatorOptions = {}) {
		if (!tfiles || tfiles.length === 0) {
			return null;
		}

		// 2️⃣ 按文件夹分组
		const groups: Record<string, TFile[]> = {};
		for (let file of tfiles) {
			const folder = file.parent?.path || "根目录";
			if (!groups[folder]) groups[folder] = [];
			groups[folder].push(file);
		}

		// 3️⃣ 转成 CardItem 结构
		const data = Object.entries(groups).map(([folder, files]: [string, TFile[]]) => {
			return {
				name: folder.split('/').pop() ?? folder, // 只显示最后一级目录名
				detail: `${files.length} 个笔记`,
				image: ((): CardItem['image'] => {
					const cover = this.ea.editor.get_frontmatter(folder, 'cover');
					return typeof cover === 'string' ? cover : 'folder';
				})(),
				action: files.map((file: TFile) => ({
					name: file.basename,
					detail: file.path,
					image: ((): CardItem['image'] => {
						const cover = this.ea.editor.get_frontmatter(file, 'cover');
						return typeof cover === 'string' ? cover : 'file';
					})(),
					file: file, // 👈 自定义挂载，方便后面用
					async action(_item: CardItem): Promise<void> {
					}
				}))
			};
		});

		// 4️⃣ 打开卡片选择器
		const result = await this.ea.dialog_cards(data, options);

		// 5️⃣ 返回选中的 TFile
		return result?.file || null;
	}

	query_tfiles_by_datacore(query: string) {
		if(!this.ea.dc){
			new Notice('Datacore not found');
			return [];
		}
		query = query.trim();
		if(query==''){
			return this.get_all_tfiles();
		}
		if (!query.startsWith('@')) {
			query = '@page and'+query;
		}
		let data = this.ea.dc?.query(query);
		if (!data) {
			return [];
		}
		let tfiles = data.map((x) => this.get_tfile(x.$path ?? null));
		return tfiles.filter((x): x is TFile => x instanceof TFile);
	}

	async move(tfile: TFile|string, folder: TFolder|string) {
		let xfile = this.get_tfile(tfile,true) as TFile;
		let xfolder = this.get_tfolders(folder,true) as TFolder;
		
		if(!xfile){
			return;
		}
		if(!xfolder){
			return;
		}

		if(xfile.parent==xfolder){
			return;
		}

		const dst = xfolder.path + "/" + xfile.name;
		if(this.get_tfile(dst,true)){
			new Notice('文件已存在');
		}else{
			await this.app.fileManager.renameFile(xfile as TFile, dst);
		}	
	}
}

/** 文件名本身含 `#` 时按完整名字找。找不到则返回 null，由调用方再按 `笔记#标题` 截断。 */
function lookupFileNameContainingHash(app: App, link: string, only_first: boolean, fallback?: () => Map<string, TFile[]>): TFile | TFile[] | null {
	if (!link.includes('#')) {
		return null;
	}
	const normalized = link.replace(/\\/g, '/');
	const hasDir = normalized.includes('/');
	const byExactPath = app.vault.getFileByPath(normalized);
	if (byExactPath && (only_first || hasDir)) {
		return only_first ? byExactPath : [byExactPath];
	}
	if (!/\.[A-Za-z0-9]+$/.test(normalized)) {
		const withMd = app.vault.getFileByPath(normalized + '.md');
		if (withMd && (only_first || hasDir)) {
			return only_first ? withMd : [withMd];
		}
	}
	const base = hasDir ? normalized.slice(normalized.lastIndexOf('/') + 1) : normalized;
	const matches = (filesNamedLike(app, normalized, fallback) ?? []).filter((x) => {
		const nameHit = x.name == base || x.name == base + '.md' || x.basename == base;
		if (!nameHit) {
			return false;
		}
		return hasDir ? filePathCoversLink(x.path, normalized) : true;
	});
	if (matches.length === 0) {
		return null;
	}
	return only_first ? matches[0] : matches;
}

/** 路径要整段对上（或作为目录后缀），不能只因为文件名相同。 */
function filePathCoversLink(filePath: string, requested: string): boolean {
	const path = filePath.replace(/\\/g, '/');
	const link = requested.replace(/\\/g, '/');
	if (path === link || path === link + '.md') {
		return true;
	}
	const slash = path.lastIndexOf('/');
	const dot = path.lastIndexOf('.');
	const noExt = dot > slash ? path.slice(0, dot) : path;
	if (noExt === link) {
		return true;
	}
	return path.endsWith('/' + link) || noExt.endsWith('/' + link);
}

function filesNamedLike(app: App, link: string, fallback?: () => Map<string, TFile[]>): TFile[] | undefined {
	const lookup = uniqueFileLookup(app);
	const base = link.includes('/') ? link.slice(link.lastIndexOf('/') + 1) : link;
	const matches = lookup?.get(base.toLowerCase()) ?? lookup?.get(base.toLowerCase() + '.md');
	if (matches) { return matches; }
	const key = base.toLowerCase();
	if (fallback) { return fallback().get(key); }
	return app.vault.getFiles().filter(file => file.name.toLowerCase() === key || file.basename.toLowerCase() === key);
}
