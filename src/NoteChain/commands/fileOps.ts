import {
	Notice, TFile, TFolder
} from 'obsidian';

import type NoteChainPlugin from '../../plugin';
import { isMobileApp, desktopNode } from '../../obsidian-app';

export const cmd_sort_file_explorer = (plugin:NoteChainPlugin) => ({
	id: "sort_file_explorer",
    name: plugin.strings.cmd_sort_file_explorer,
	icon:'lucide-refresh-cw',
	callback: async () => {
		await plugin.explorer.sort(0,true);
		await plugin.explorer.set_fileitem_style();
		plugin.explorer.set_display_text();
	}
});

export const clear_inlinks = (plugin:NoteChainPlugin) => ({
	id: 'clear_inlinks',
	name: plugin.strings.clear_inlinks,
	icon:'unlink',
	callback: () => {
		void plugin.clear_inlinks();
	}
});

export const move_file_to_another_folder = (plugin:NoteChainPlugin) => ({
	id: 'move_file_to_another_folder',
	name: plugin.strings.move_file_to_another_folder,
	icon:'folder-tree',
	callback: async () => {
        let tfiles = await plugin.easyapi.file.get_selected_files(true,false);
		if (tfiles.length == 0) { return; }

		let folders = plugin.easyapi.file.get_all_folders();
		folders = plugin.chain.sort_folders_by_mtime(
			folders
		).filter((f:TFolder) => f != tfiles[0].parent);

		let folder: TFolder | null = null;
		if (tfiles[0].extension === 'md') {
			folders = folders.filter((f: TFolder) => plugin.chain.filter_user_ignore(f));
		}
		try {
			folder = await plugin.easyapi.dialog_suggest(
				plugin.utils.array_prefix_id(
					folders.map((f: TFolder) => f.path)
				), folders
			);
			if (!(folder instanceof TFolder)) { return; }
		} catch {
			// user cancelled folder picker or rename failed
		}

		if(!folder){
			return;
		}
		const parents = new Set<TFolder>();
		for (const tfile of tfiles) {
			if (tfile.parent) { parents.add(tfile.parent); }
		}
		const ordered = plugin.chain.sort_tfiles_by_chain(
			tfiles.filter((f) => f.extension === 'md')
		).filter((f): f is TFile => f instanceof TFile);
		const leaving = new Map<TFolder, Set<TFile>>();
		for (const note of ordered) {
			if (!note.parent || note.parent === folder) { continue; }
			let set = leaving.get(note.parent);
			if (!set) {
				set = new Set();
				leaving.set(note.parent, set);
			}
			set.add(note);
		}

		plugin._suspendChainOnRename++;
		for (const parent of parents) { plugin.quiet_chain_sort(parent.path, 30000); }
		plugin.quiet_chain_sort(folder.path, 30000);
		try {
			for (const tfile of tfiles) {
				await plugin.easyapi.file.move(tfile, folder);
			}
			for (const [src, set] of leaving) {
				await plugin.chain.bridge_moved_away(src, set);
			}
			const landed = ordered.filter((f) => f.parent === folder);
			if (landed.length > 1) {
				const now = plugin.chain.sort_tfiles_by_chain(landed)
					.filter((f): f is TFile => f instanceof TFile);
				const same = now.length === landed.length && now.every((f, i) => f === landed[i]);
				if (!same) {
					await plugin.chain.chain_concat_tfiles(landed);
				}
			}
		} finally {
			plugin._suspendChainOnRename--;
			for (const parent of parents) { plugin.chain.refresh_folder(parent, true); }
			plugin.chain.refresh_folder(folder, true);
			await plugin.explorer.sort();
		}
	}
});

export const replace_notes_with_regx = (plugin:NoteChainPlugin) => ({
	id: 'replace_notes_with_regx',
	name: plugin.strings.replace_notes_with_regx,
	icon:'regex',
	callback: async () => {
		let notes = await plugin.chain.suggester_notes();
		if (notes?.length > 0) {
			try {
				let regs = await plugin.easyapi.dialog_prompt('Enter the regular expression to replace.');
				if (regs == null) {
					return;
				}
				let reg = new RegExp(regs, 'g');

				let target = await plugin.easyapi.dialog_prompt('Enter the target string.');
				if (target == null) {
					return;
				}
				target = target.replace(
					/\\n/g, '\n'
				);
				for (let note of notes) {
					await plugin.easyapi.editor.replace(note, reg, target);
				}
			} catch {
				// replace cancelled or regex invalid
			}

		}
	}
});

export const cmd_file_open_with_system_app = (plugin:NoteChainPlugin) => ({
	id: 'cmd_file_open_with_system_app',
	name: plugin.strings.cmd_file_open_with_system_app,
	icon:'book-open',
	callback: async () => {
		let nc = plugin;
		if(isMobileApp(nc.app)){return;}
		let tfile = nc.chain.current_note;
		if(tfile){
			let items = await nc.chain.get_file_links(tfile);

			let keys = Object.keys(items);
			let key = await nc.easyapi.dialog_suggest(
				nc.utils.array_prefix_id(keys),
				keys
			)
			
			if(key){
				let item = items[key];
				const electron = desktopNode<{ remote?: { shell?: { openExternal: (u: string) => unknown; openPath: (p: string) => unknown } } }>('electron');
				const shell = electron?.remote?.shell;
				if (!shell) return;
				if(item.startsWith('https://') || item.startsWith('http://')){
					void shell.openExternal(item);
				}else{
					void shell.openPath(item);
				}
				
			}
		}
	}
});

export const cmd_file_show_in_system_explorer = (plugin:NoteChainPlugin) => ({
	id: 'cmd_file_show_in_system_explorer',
	name: plugin.strings.cmd_file_show_in_system_explorer,
	icon:'book-open-text',
	callback: async () => {
		let nc = plugin;
		if(isMobileApp(nc.app)){return;}
		let tfile = nc.chain.current_note;
		if(tfile){
			let items = await nc.chain.get_file_links(tfile);
			let keys = Object.keys(items);
			let key = await nc.easyapi.dialog_suggest(
				nc.utils.array_prefix_id(keys),
				keys
			)
			
			if(key){
				let item = items[key]
				const electron = desktopNode<{ remote?: { shell?: { openExternal: (u: string) => unknown; showItemInFolder: (p: string) => unknown } } }>('electron');
				const shell = electron?.remote?.shell;
				if (!shell) return;
				if(item.startsWith('https://') || item.startsWith('http://')){
					await shell.openExternal(item);
				}else{
					await shell.showItemInFolder(item);
				}
			}
		}
	}
});

export const cmd_file_rename = (plugin:NoteChainPlugin) => ({
	id: 'cmd_file_rename',
	name: plugin.strings.cmd_file_rename,
	icon: 'pen-line',
	callback: async () => {
		let nc = plugin;
		if(isMobileApp(nc.app)){return;}
		let tfile = nc.chain.current_note;

		if(tfile){
			let items:{[key:string]:TFile} = {}
			let links = nc.easyapi.file.get_inlinks(tfile,false);
			for(let i of links){
				if(i.extension==='md'){
					items['ℹ️ '+i.basename] = i;
				}else{
					items['ℹ️ '+i.name] = i;
				}
			}
			links = nc.easyapi.file.get_outlinks(tfile,false);
			for(let i of links){
				if(i.extension==='md'){
					items['🅾️ '+i.basename] = i;
				}else{
					items['🅾️ '+i.name] = i;
				}
			}

			let keys = Object.keys(items);
			
			let key = await nc.easyapi.dialog_suggest(
				nc.utils.array_prefix_id(keys),
				keys,
			)

			if(key){
				let note = items[key];
				let res = await nc.easyapi.dialog_prompt('New Name','',note.basename);
				if(res && !(res===note.basename) && !(res==='')){
					if (!note.parent) { return; }
					let npath = note.parent.path+'/'+res+'.'+note.extension;
					let dst = plugin.easyapi.file.get_tfile(res+'.'+note.extension);
					if(dst){
						new Notice('Exist:'+res+note.extension,3000);
					}else{
						await nc.app.fileManager.renameFile(note,npath);
					}
				}
			}
		}
	}
});

