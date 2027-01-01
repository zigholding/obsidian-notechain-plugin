import {
	TAbstractFile,
	TFile,
	TFolder,
	Notice
} from 'obsidian';

import NoteChainPlugin from './plugin';
import { moveSelectedNotesAsNext } from './NoteChain/chainInsert';
import { isOnlineHtmlFile, openHtmlInOnline } from './NoteChain/commands/desktopExtras';
import { isMobileApp } from './obsidian-app';

const explorerMetaByFile = new WeakMap<TFile, { chain: string; appearance: string }>();

function explorerMetaSnapshot(plugin: NoteChainPlugin, file: TFile): { chain: string; appearance: string } {
	const nc = plugin.settings.notechain;
	const ed = plugin.editor;
	return {
		chain: JSON.stringify([
			ed.get_frontmatter(file, nc.field_of_prevnote),
			ed.get_frontmatter(file, nc.field_of_nextnote),
			ed.get_frontmatter(file, 'FolderPrevNote'),
			ed.get_frontmatter(file, 'FolderPrevNoteOffset'),
		]),
		// Inherited title templates and style functions can reference any property.
		appearance: JSON.stringify(plugin.app.metadataCache.getFileCache(file)?.frontmatter ?? {}),
	};
}

const onFileOpen = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(
		plugin.app.workspace.on('file-open', (file) => {
			void plugin.ufunc_on_file_open(file);
		})
	);
};

const onDeleteFile = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(plugin.app.vault.on(
		'delete',
		async (file: TAbstractFile) => {
			plugin.explorer.forget_config_target(file);
			if (file instanceof TFile) {
				plugin.explorer.refresh_metadata(file, true);
				await plugin.chain.chain_pop_node(file, true);
			}
			if (file.parent) {
				plugin.chain.refresh_folder(file.parent);
			}
			await plugin.explorer.sort();
		}
	));
};

const onCreateFile = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(plugin.app.vault.on(
		'create',
		async (file: TAbstractFile) => {
			if (file.parent) {
				plugin.chain.refresh_folder(file.parent);
			}
			await plugin.explorer.sort();
			if (plugin.settings.notechain.auto_notechain && file instanceof TFile) {
				plugin.schedule_auto_notechain(file);
			}
		}
	));
};

const onRenameFile = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(plugin.app.vault.on(
		'rename',
		async (file: TAbstractFile, oldPath: string) => {
			if (file instanceof TFile) plugin.explorer.refresh_metadata(file, true);
			if (file instanceof TFolder) {
				plugin.note_folder_renamed(oldPath, file.path);
			}
			const slash = oldPath.lastIndexOf('/');
			const oldFolder = slash >= 0
				? plugin.app.vault.getFolderByPath(oldPath.slice(0, slash))
				: plugin.app.vault.getFolderByPath('/');
			const sameFolder = oldFolder == file.parent;
			const folderCascade = plugin.is_descendant_folder_rename(oldPath, file.path);
			if (folderCascade) {
				if (file instanceof TFolder) {
					plugin.chain.remap_children_folder_path(oldPath, file.path);
				}
				const quietPath = file instanceof TFolder ? file.path : (file.parent?.path ?? '');
				plugin.quiet_chain_sort(quietPath, 8000);
				if (file.parent) {
					plugin.quiet_chain_sort(file.parent.path, 8000);
				}
				plugin.explorer.refresh_display_text(file);
				void plugin.explorer.set_fileitem_style_of_file(file);
				plugin.schedule_explorer_sort();
				return;
			} else if (plugin._suspendChainOnRename > 0) {
				if (file.parent) { plugin.quiet_chain_sort(file.parent.path, 30000); }
				if (oldFolder) { plugin.quiet_chain_sort(oldFolder.path, 30000); }
				return;
			} else if (file instanceof TFolder) {
				plugin.chain.remap_children_folder_path(oldPath, file.path);
				plugin.quiet_chain_sort(file.path, 8000);
				if (file.parent) { plugin.quiet_chain_sort(file.parent.path, 8000); }
				if (oldFolder && oldFolder !== file.parent) {
					plugin.quiet_chain_sort(oldFolder.path, 8000);
				}
				plugin.schedule_explorer_sort();
			} else if (sameFolder) {
				if (file.parent) {
					plugin.quiet_chain_sort(file.parent.path, 1500);
				}
			} else {
				// Cross-folder move. Keep Prev/Next as they are so a moved run stays in order.
				if (file.parent) { plugin.quiet_chain_sort(file.parent.path, 2500); }
				if (oldFolder) { plugin.quiet_chain_sort(oldFolder.path, 2500); }
				if (oldFolder && file instanceof TFile && file.extension === 'md') {
					plugin.note_moved_from(oldFolder, file);
				}
				plugin.schedule_folder_chain_refresh(file.parent, 2000);
				plugin.schedule_folder_chain_refresh(oldFolder, 2000);
			}
			await plugin.explorer.sort();
			const refreshLabels = () => {
				plugin.explorer.refresh_display_text(file);
				void plugin.explorer.set_fileitem_style_of_file(file);
				void plugin.explorer.sort();
			};
			refreshLabels();
			// Files rewrites innerEl after vault 'rename'; paint again once its handler has run.
			window.setTimeout(refreshLabels, 50);
			window.setTimeout(refreshLabels, 250);
		}
	));
};

const onFileMenuCreateNextNote = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(
		plugin.app.workspace.on('file-menu', (menu, file) => {
			if (file instanceof TFile) {
				menu.addItem((item) => {
					item
						.setTitle(plugin.strings.filemenu_create_next_note)
						.setIcon('file-plus')
						.onClick(async () => {
							const filename = await plugin.easyapi.dialog_prompt('File name');
							if (!filename) { return; }
							const dst = file.parent ? file.parent.path + '/' + filename + '.md' : filename + '.md';
							if (plugin.easyapi.file.get_tfile(dst)) {
								new Notice('Exists:' + file.path, 3000);
							} else {
								const tfile = await plugin.app.vault.create(dst, '');
								await plugin.chain.chain_insert_node_after(tfile, file);

								await plugin.editor.set_frontmatter_align_file(
									file, tfile, plugin.settings.notechain.field_of_confluence_tab_format
								);

								await plugin.chain.open_note(tfile, false, false);
							}
						});
				});
			}
		})
	);
};

const onFileMenuMoveAsNextNote = (plugin: NoteChainPlugin) => {
	plugin.registerEvent(
		plugin.app.workspace.on('file-menu', (menu, file) => {
			if (file instanceof TFile && file.extension == 'md') {
				menu.addItem((item) => {
					item
						.setTitle(plugin.strings.filemenu_move_as_next_note)
						.setIcon('hand')
						.onClick(async () => {
							const anchor = await plugin.chain.sugguster_note();
							if (anchor) {
								await plugin.chain.chain_insert_node_after(file, anchor);
								await plugin.editor.set_frontmatter_align_file(
									anchor, file, plugin.settings.notechain.field_of_confluence_tab_format
								);

								if (file.parent != anchor.parent && anchor.parent) {
									const dst = anchor.parent.path + '/' + file.name;
									await plugin.app.fileManager.renameFile(file, dst);
								}
								await plugin.explorer.sort();
							}
						});
				});
			} else if (file instanceof TFolder) {
				menu.addItem((item) => {
					item
						.setTitle(plugin.strings.filemenu_move_as_next_note)
						.setIcon('hand')
						.onClick(async () => {
							let notes = file.parent?.children;
							if (notes) {
								notes = plugin.chain.sort_tfiles_by_chain(notes);
								notes = notes.filter((x: TAbstractFile) => x != file);
								const anchor = await plugin.easyapi.dialog_suggest(
									notes.map((x: TAbstractFile) => x instanceof TFile ? '📃' + x.basename : '📁' + x.name),
									notes
								);
								if (!anchor || !(anchor instanceof TFile || anchor instanceof TFolder)) { return; }
								await plugin.chain.move_folder_as_next_note(file, anchor);
								new Notice(`${anchor instanceof TFile ? anchor.basename : anchor.name}-->${file.name}`);
								plugin.chain.refresh_tfile(file);
								await plugin.explorer.sort(0, true);
							}
						});
				});
			}
			const selector = document.querySelectorAll(
				'.tree-item-self.is-selected'
			);
			let items = Object.values(selector).map((x) => (x as HTMLElement).dataset?.path);
			let tfiles = items.map(x => plugin.easyapi.file.get_tfile(x ?? null)).filter((x): x is TFile => x instanceof TFile && x.extension == 'md');
			if (tfiles.length > 1) {
				menu.addItem((item) => {
					item
						.setTitle(plugin.strings.filemenu_move_as_next_notes)
						.setIcon('hand')
						.onClick(async () => {
							await moveSelectedNotesAsNext(plugin, tfiles, { alignConfluenceTab: true });
						});
				});
			}
		})
	);
};

const onFileMenuOpenHtmlOnline = (plugin: NoteChainPlugin) => {
	if (isMobileApp(plugin.app)) return;
	plugin.registerEvent(
		plugin.app.workspace.on('file-menu', (menu, file) => {
			if (!(file instanceof TFile) || !isOnlineHtmlFile(file)) return;
			menu.addItem((item) => {
				item
					.setTitle(plugin.strings.cmd_open_html_online)
					.setIcon('globe')
					.onClick(() => {
						void openHtmlInOnline(plugin, file);
					});
			});
		})
	);
};

const onMetadataChanged = (plugin: NoteChainPlugin) => {
	const timers = new Map<TFile, number>();
	plugin.register(() => {
		for (const timer of timers.values()) window.clearTimeout(timer);
		timers.clear();
	});
	plugin.registerEvent(plugin.app.metadataCache.on('changed', (file) => {
		window.clearTimeout(timers.get(file));
		timers.set(file, window.setTimeout(() => {
			timers.delete(file);
			void applyExplorerMetadata(plugin, file);
		}, 150));
	}));
};

async function applyExplorerMetadata(plugin: NoteChainPlugin, file: TFile) {
	const folderPath = file.parent?.path ?? '';
	const snapshot = explorerMetaSnapshot(plugin, file);
	const prevSnapshot = explorerMetaByFile.get(file);
	explorerMetaByFile.set(file, snapshot);

	const busy = plugin._autoNotechainBusy?.has(folderPath);
	const quiet = plugin.is_chain_sort_quiet(folderPath);
	const chainChanged = prevSnapshot && prevSnapshot.chain !== snapshot.chain;
	if (!busy && chainChanged && file.parent && !quiet) {
		plugin.chain.refresh_folder(file.parent);
		await plugin.explorer.sort(0, false);
	}

	const appearanceChanged = prevSnapshot?.appearance !== snapshot.appearance;
	if (!appearanceChanged && !chainChanged && !busy) return;
	if (quiet && !busy) plugin.quiet_chain_sort(folderPath);

	plugin.explorer.refresh_metadata(file);
}

const eventBuilders = [
	onFileOpen,
	onDeleteFile,
	onCreateFile,
	onRenameFile,
	onFileMenuCreateNextNote,
	onFileMenuMoveAsNextNote,
	onFileMenuOpenHtmlOnline,
	onMetadataChanged
];

export function addEvents(plugin: NoteChainPlugin) {
	eventBuilders.forEach((c) => {
		c(plugin);
	});
}

