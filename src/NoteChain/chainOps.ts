import {
	Notice,
	TAbstractFile,
	TFile,
	TFolder,
	App
} from 'obsidian';
import type NoteChainPlugin from '../plugin';
import type { NoteChain } from '../NoteChain';

export class NoteChainChainOps {
	plugin!: NoteChainPlugin;
	app!: App;
	prev!: string;
	next!: string;
	children!: Record<string, TAbstractFile[]>;


	/**
	 * Close the gap left in `folder` after `moved` notes leave.
	 * Only notes that stayed are rewritten. The moved notes keep their own Prev/Next.
	 */
	async bridge_moved_away(this: NoteChain, folder: TFolder, moved: Set<TFile>) {
		if (!folder || moved.size === 0) { return; }
		const stayList = folder.children.filter((f): f is TFile =>
			f instanceof TFile && f.extension === 'md' && !moved.has(f)
		);
		const stay = new Set(stayList);
		for (const note of stayList) {
			let next = this.get_next_note(note) ?? null;
			if (!next || !moved.has(next) || stay.has(next)) { continue; }
			const walked = new Set<TFile>();
			while (next && moved.has(next) && !stay.has(next) && !walked.has(next)) {
				walked.add(next);
				next = this.get_next_note(next) ?? null;
			}
			if (next && stay.has(next)) {
				if (this.get_next_note(note) !== next) {
					await this.chain_link_prev_next(note, next);
				}
			} else {
				await this.chain_set_next(note, null);
			}
		}
		for (const note of stayList) {
			const prev = this.get_prev_note(note) ?? null;
			if (prev && moved.has(prev) && !stay.has(prev)) {
				await this.chain_set_prev(note, null);
			}
		}
	}

	/** True when frontmatter already has Prev/Next, even if the target is not in this folder yet. */
	note_has_chain_link(this: NoteChain, note: TFile): boolean {
		if (!this.app.metadataCache.getFileCache(note)) { return false; }
		const prev = this.plugin.editor.get_frontmatter(note, this.prev);
		const next = this.plugin.editor.get_frontmatter(note, this.next);
		return (typeof prev === 'string' && prev !== '') || (typeof next === 'string' && next !== '');
	}

	/**
	 * Append notes that have no Prev/Next yet.
	 * Notes that already have a link are left alone (move, rename, sync).
	 */
	async chain_fill_folder_orphans(this: NoteChain, file: TFile, notes: TFile[]) {
		if (!file || notes.length === 0) { return false; }

		const linked: TFile[] = [];
		const blanks: TFile[] = [];
		for (const note of notes) {
			if (!this.app.metadataCache.getFileCache(note)) { continue; }
			if (this.note_has_chain_link(note)) { linked.push(note); }
			else { blanks.push(note); }
		}
		if (blanks.length === 0) { return false; }

		const folderPath = file.parent?.path ?? '';
		const base: TAbstractFile[] = this.children[folderPath] ?? notes;
		const baseIndex = (f: TFile) => {
			const i = base.indexOf(f);
			return i >= 0 ? i : Number.MAX_SAFE_INTEGER;
		};
		const byBaseThenName = (a: TFile, b: TFile) => {
			const d = baseIndex(a) - baseIndex(b);
			return d !== 0 ? d : a.name.localeCompare(b.name);
		};
		const orderedBlanks = [...blanks].sort(byBaseThenName);

		if (linked.length === 0) {
			if (orderedBlanks.length <= 1) { return false; }
			await this.chain_concat_tfiles(orderedBlanks);
			return true;
		}

		const noteSet = new Set(linked);
		const visited = new Set<TFile>();
		const chains: TFile[][] = [];
		for (const note of linked) {
			if (visited.has(note)) { continue; }
			const chain = this.get_chain_among(note, noteSet);
			for (const n of chain) { visited.add(n); }
			if (chain.length > 0) { chains.push(chain); }
		}
		if (chains.length === 0) { return false; }
		chains.sort((a, b) => {
			if (b.length !== a.length) { return b.length - a.length; }
			return Math.min(...a.map(baseIndex)) - Math.min(...b.map(baseIndex));
		});
		const tail = chains[0][chains[0].length - 1];
		await this.chain_concat_tfiles([tail, ...orderedBlanks]);
		return true;
	}

	async chain_set_prev(this: NoteChain, tfile: TFile, prev: TFile | null) {
		if (tfile == null || tfile == prev) { return; }
		if (this.get_prev_note(tfile) == prev) {
			if (prev == null) {
				if (this.plugin.editor.get_frontmatter(tfile, this.prev) != null) {
					await this.plugin.editor.set_frontmatter(
						tfile, this.prev, null
					)
				}
			}
			return;
		}
		let msg = `Note Chain: ${prev?.basename} --> 🏠${tfile.basename}`;
		if (prev == null) {
			await this.plugin.editor.set_frontmatter(
				tfile, this.prev, null
			);
		} else {
			await this.plugin.editor.set_frontmatter(
				tfile, this.prev, this.plugin.easyapi.file.get_link_of_file(prev)
			);
		}
		if (this.plugin.settings.notechain.notice_while_modify_chain) {
			new Notice(msg, 5000);
		}
	}

	async chain_set_next(this: NoteChain, tfile: TFile, next: TFile | null) {
		if (tfile == null || tfile == next) { return; }
		if (this.get_next_note(tfile) == next) {
			if (next == null) {
				if (this.plugin.editor.get_frontmatter(tfile, this.next) != null) {
					await this.plugin.editor.set_frontmatter(
						tfile, this.next, null
					)
				}
			}
			return;
		}
		let msg = `Note Chain: 🏠${tfile?.basename} <-- ${next?.basename}`;
		if (next == null) {
			await this.plugin.editor.set_frontmatter(
				tfile, this.next, null
			);
		} else {
			await this.plugin.editor.set_frontmatter(
				tfile, this.next, this.plugin.easyapi.file.get_link_of_file(next)
			);
		}
		if (this.plugin.settings.notechain.notice_while_modify_chain) {
			new Notice(msg, 5000);
		}
	}

	// 将 tfiles 移动为 anchor 的后置笔记
	async chain_set_next_files(this: NoteChain, tfiles: Array<TFile>, anchor: TFile | null, same_folder = true, align = true) {
		if (!anchor || !tfiles?.length || tfiles.includes(anchor)) { return false; }
		const ordered = [...new Set(this.sort_tfiles_by_chain(tfiles)
			.filter((f): f is TFile => f instanceof TFile && f.extension === 'md'))];
		const leaving = new Map<TFolder, Set<TFile>>();
		const linked: TFile[] = [];
		this.plugin._suspendChainOnRename++;
		try {
			for (const tfile of ordered) {
				if (!anchor.parent || !tfile.parent) { continue; }
				if (same_folder && tfile.parent.path !== anchor.parent.path) {
					const oldFolder = tfile.parent;
					const dst = anchor.parent.path === '/' ? tfile.name : anchor.parent.path + '/' + tfile.name;
					try {
						await this.app.fileManager.renameFile(tfile, dst);
					} catch {
						new Notice('Note Chain: could not move ' + tfile.name);
						continue;
					}
					let set = leaving.get(oldFolder);
					if (!set) {
						set = new Set();
						leaving.set(oldFolder, set);
					}
					set.add(tfile);
				}
				linked.push(tfile);
			}
			for (const [folder, set] of leaving) {
				await this.bridge_moved_away(folder, set);
			}
			if (linked.length === 0) { return false; }
			for (const tfile of linked) {
				await this.chain_pop_node(tfile);
			}
			const anchorNext = this.get_next_note(anchor);
			const seq: TFile[] = [anchor, ...linked];
			if (anchorNext && !seq.includes(anchorNext)) { seq.push(anchorNext); }
			await this.chain_concat_tfiles(seq);
			if (align) {
				for (const dst of linked) {
					await this.plugin.editor.set_frontmatter_align_file(
						anchor, dst, this.plugin.settings.notechain.field_of_confluence_tab_format
					);
				}
			}
			return true;
		} finally {
			this.plugin._suspendChainOnRename--;
			for (const folder of leaving.keys()) { this.refresh_folder(folder, true); }
			if (anchor.parent) { this.refresh_folder(anchor.parent, true); }
			void this.plugin.explorer?.sort();
		}
	}

	async chain_set_prev_next(this: NoteChain, tfile: TFile, prev: TFile, next: TFile) {
		if (tfile == null || prev == next || tfile == prev || tfile == next) { return; }

		if (this.get_prev_note(tfile) == prev) {
			await this.chain_set_next(tfile, next);
			return;
		}

		if (this.get_next_note(tfile) == next) {
			await this.chain_set_prev(tfile, prev);
			return;
		}

		let msg = `Note Chain: ${prev?.basename} --> 🏠${tfile?.basename} <-- ${next?.basename}`;
		let fm: Record<string, unknown> = {};
		fm[this.prev] = this.plugin.easyapi.file.get_link_of_file(prev);
		fm[this.next] = this.plugin.easyapi.file.get_link_of_file(next);
		await this.plugin.editor.set_multi_frontmatter(tfile, fm);
		if (this.plugin.settings.notechain.notice_while_modify_chain) {
			new Notice(msg, 5000);
		}
	}

	async chain_link_prev_next(this: NoteChain, prev: TFile, next: TFile) {
		await this.chain_set_prev(next, prev);
		await this.chain_set_next(prev, next);
	}

	async chain_concat_tfiles(this: NoteChain, tfiles: Array<TFile | null | undefined>) {
		const files = [...new Set(tfiles.filter((f): f is TFile => f instanceof TFile))];
		if (files.length === 0) { return; }
		// 清除自闭环
		let prev = this.get_prev_note(files[0]);
		if (prev && files.contains(prev)) {
			await this.chain_set_prev(files[0], null);
		}

		// 清除自闭环
		let next = this.get_next_note(files[files.length - 1]);
		if (next && files.contains(next)) {
			await this.chain_set_next(files[files.length - 1], null);
		}
		if (files.length <= 1) {
			return;
		}
		let N = files.length;
		await this.chain_set_next(files[0], files[1]);
		await this.chain_set_prev(files[N - 1], files[N - 2]);
		for (let i = 1; i < files.length - 1; i++) {
			await this.chain_set_prev_next(files[i], files[i - 1], files[i + 1])
		}
	}

	async chain_pop_node(this: NoteChain, tfile: TFile, deleted = false) {
		const [oldPrev, oldNext] = this.get_neighbors(tfile);
		// Do not rewrite a neighbour that no longer points back (e.g. after a batch move).
		const prev = oldPrev && oldPrev !== tfile && (deleted || this.get_next_note(oldPrev) === tfile) ? oldPrev : null;
		const next = oldNext && oldNext !== tfile && (deleted || this.get_prev_note(oldNext) === tfile) ? oldNext : null;
		if (prev && next && prev !== next) {
			await this.chain_link_prev_next(prev, next);
		} else {
			if (prev) { await this.chain_set_next(prev, null); }
			if (next) { await this.chain_set_prev(next, null); }
		}
		if (!deleted) {
			await this.chain_set_prev(tfile, null);
			await this.chain_set_next(tfile, null);
		}
	}

	async chain_insert_node_as_head(this: NoteChain, tfile: TFile, anchor: TFile) {
		const head = this.get_first_note(anchor);
		if (!head || head === tfile) { return; }
		await this.chain_insert_node_before(tfile, head);
	}

	async chain_insert_node_as_tail(this: NoteChain, tfile: TFile, anchor: TFile) {
		const tail = this.get_last_note(anchor);
		if (!tail || tail === tfile) { return; }
		await this.chain_insert_node_after(tfile, tail);
	}

	async chain_insert_node_after(this: NoteChain, tfile: TFile, anchor: TFile) {
		if (tfile === anchor || this.get_next_note(anchor) === tfile) { return; }
		await this.chain_pop_node(tfile);
		const next = this.get_next_note(anchor);
		await this.chain_concat_tfiles([anchor, tfile, next]);
	}

	async chain_insert_node_before(this: NoteChain, tfile: TFile, anchor: TFile) {
		if (tfile === anchor || this.get_prev_note(anchor) === tfile) { return; }
		await this.chain_pop_node(tfile);
		const prev = this.get_prev_note(anchor);
		await this.chain_concat_tfiles([prev, tfile, anchor]);
	}

	async chain_insert_folder_after(this: NoteChain, tfile: TFile, anchor: TFile) {
		if (!tfile.parent || tfile.parent.parent != anchor.parent) {
			return;
		}
		let note = this.plugin.easyapi.file.get_tfile(tfile.parent.name);
		if (!note) {
			return;
		}
		await this.plugin.editor.set_multi_frontmatter(
			note,
			{
				"FolderPrevNote": this.plugin.easyapi.file.get_link_of_file(anchor),
				"FolderPrevNoteOffset": 0.5,
			}
		)
	}

	async chain_suggester_tfiles(this: NoteChain, tfile = this.current_note, mode = 'suggester') {
		let notes = this.plugin.easyapi.file.get_brothers(tfile);
		if (notes.length == 0) { return; }

		let files = await this.suggester_sort(notes);
		await this.chain_concat_tfiles(files);
	}

}
