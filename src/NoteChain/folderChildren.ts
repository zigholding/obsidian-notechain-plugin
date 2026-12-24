import {
	App,
	TAbstractFile,
	TFile, TFolder
} from 'obsidian';
import type NoteChainPlugin from '../plugin';
import type { NoteChain } from '../NoteChain';
import { asFileExplorerView } from '../obsidian-app';

const DIGIT_CHUNK = /(\d+)/;

function isDigitToken(s: string): boolean {
	if (s.length === 0) return false;
	for (let i = 0; i < s.length; i++) {
		const c = s.charCodeAt(i);
		if (c < 48 || c > 57) return false;
	}
	return true;
}

function stripLeadingZeros(s: string): string {
	let i = 0;
	while (i < s.length - 1 && s.charAt(i) === '0') i++;
	return s.slice(i);
}

function compareDigitTokens(sa: string, sb: string): number {
	const a = stripLeadingZeros(sa);
	const b = stripLeadingZeros(sb);
	if (a.length !== b.length) return a.length - b.length;
	if (a !== b) return a < b ? -1 : 1;
	return sa.length - sb.length;
}

/** Natural order: same surrounding text, compare extracted numbers (1, 2, 10 not 1, 10, 2). */
export function compareFileNamesNumeric(a: string, b: string): number {
	if (a === b) return 0;
	const pa = a.split(DIGIT_CHUNK);
	const pb = b.split(DIGIT_CHUNK);
	const n = Math.max(pa.length, pb.length);
	for (let i = 0; i < n; i++) {
		const sa = pa[i] ?? '';
		const sb = pb[i] ?? '';
		if (sa === sb) continue;
		if (isDigitToken(sa) && isDigitToken(sb)) {
			const c = compareDigitTokens(sa, sb);
			if (c !== 0) return c;
			continue;
		}
		return sa.localeCompare(sb);
	}
	return 0;
}

export class NoteChainFolderChildren {
	plugin!: NoteChainPlugin;
	app!: App;
	prev!: string;
	next!: string;
	children!: Record<string, TAbstractFile[]>;


	children_as_chain(this: NoteChain, root = '/'): TAbstractFile[] {
		let items = []
		for (let k of this.children[root]) {
			items.push(k)
			if (k instanceof TFolder) {
				let sitems = this.children_as_chain(k.path);
				for (let i of sitems) {
					items.push(i)
				}
			}
		}
		return items;
	}

	init_children(this: NoteChain) {
		const next: Record<string, TAbstractFile[]> = {};
		const explorer = this.plugin.explorer?.file_explorer;
		for (const folder of this.plugin.easyapi.file.get_all_folders()) {
			const children = folder.children.slice();
			const sorted = explorer ? this.sort_tfiles(children, explorer.sortOrder) : children;
			next[folder.path] = this.sort_tfiles_by_chain(sorted);
		}
		this.children = next;
	}

	refresh_folder(this: NoteChain, tfolder: TFolder, force = false) {
		if (!tfolder?.children) {
			return;
		}
		if (!force && this.plugin.is_chain_sort_quiet(tfolder.path)) {
			return;
		}
		if (!this.children) {
			this.children = {};
		}
		let tfiles = tfolder.children.slice();
		if (this.plugin.explorer?.file_explorer) {
			tfiles = this.sort_tfiles(
				tfiles,
				this.plugin.explorer.file_explorer.sortOrder
			);
		}
		this.children[tfolder.path] = this.sort_tfiles_by_chain(
			tfiles
		);
	}

	refresh_tfile(this: NoteChain, tfile: TAbstractFile) {
		if (tfile.parent?.children) {
			this.refresh_folder(tfile.parent);
		}
	}

	/** Keep chain order across a folder path change; TFile/TFolder identities stay the same. */
	remap_children_folder_path(this: NoteChain, oldPath: string, newPath: string) {
		if (!this.children || oldPath === newPath) {
			return;
		}
		const prefix = oldPath + '/';
		const keys = Object.keys(this.children);
		for (const k of keys) {
			let nk: string | null = null;
			if (k === oldPath) {
				nk = newPath;
			} else if (oldPath !== '/' && k.startsWith(prefix)) {
				nk = newPath + k.slice(oldPath.length);
			}
			if (nk && nk !== k) {
				this.children[nk] = this.children[k];
				delete this.children[k];
			}
		}
	}

	sort_folders_by_mtime(this: NoteChain, folders: Array<TFolder>, reverse = true) {
		function ufunc(f: TFolder) {
			const mtimes = f.children
				.filter((child): child is TFile => child instanceof TFile)
				.map((file) => file.stat.mtime);
			return mtimes.length > 0 ? Math.max(...mtimes) : 0;
		}
		let res = folders.sort((a, b) => ufunc(a) - ufunc(b));
		if (reverse) {
			res = res.reverse();
		}
		return res;
	}

	indexOfFolder(this: NoteChain, tfile: TFolder, tfiles: Array<TFile>) {
		let info = this.get_folder_pre_info(tfile);

		let idx = -1;
		const prev = info.prev;
		if (!prev && !this.plugin.settings.notechain.isFolderFirst) {
			return tfiles.length + 1;
		}
		let anchor = typeof prev === 'string'
			? this.plugin.easyapi.file.get_tfile(prev)
			: null;
		if (anchor) {
			idx = tfiles.indexOf(anchor)
		}

		let offset = info.offset
		if (typeof (offset) == 'string') {
			idx = idx + parseFloat(offset);
		} else {
			idx = idx + offset;
		}
		return idx;
	}

	sort_tfiles<T extends TAbstractFile>(this: NoteChain, files: T[], field: unknown): T[] {
		const mtime = (f: TAbstractFile) => f instanceof TFile ? f.stat.mtime : 0;
		const ctime = (f: TAbstractFile) => f instanceof TFile ? f.stat.ctime : 0;
		if (typeof field === 'string') {
			if (field === 'name' || field === 'alphabetical') {
				return files.sort(
					(a, b) => (a.name.localeCompare(b.name))
				);
			} else if (field === 'nameNumeric' || field === 'name-numeric') {
				return files.sort(
					(a, b) => compareFileNamesNumeric(a.name, b.name)
				);
			} else if (field === 'mtime' || field === 'byModifiedTime') {
				return files.sort(
					(a, b) => (mtime(a) - mtime(b))
				)
			} else if (field === 'ctime' || field === 'byCreatedTime') {
				return files.sort(
					(a, b) => (ctime(a) - ctime(b))
				)
			} else if (field === 'alphabeticalReverse') {
				return files.sort(
					(b, a) => (a.name.localeCompare(b.name))
				);
			} else if (field === 'byModifiedTimeReverse') {
				return files.sort(
					(b, a) => (mtime(a) - mtime(b))
				)
			} else if (field === 'byCreatedTimeReverse') {
				return files.sort(
					(b, a) => (ctime(a) - ctime(b))
				)
			} else if (field === 'chain') {
				return this.sort_tfiles_by_chain(files) as T[];
			}
			return files;
		} else if (typeof field === 'object') {
			if (field instanceof Array) {
				let nfiles = this.sort_tfiles(files, field[0]);
				if (field.length >= 2) {
					if (field[1] === 'x') {
						return nfiles.reverse()
					}
				}
				return nfiles;
			}
		}
		return files;
	}

	sort_tfiles_by_chain(this: NoteChain, tfiles: Array<TAbstractFile>) {
		let baseOrder: TAbstractFile[] | null = null;
		if (tfiles.length > 0) {
			const parentPaths = new Set(
				tfiles
					.map(f => f.parent?.path)
					.filter((p): p is string => !!p)
			);
			if (parentPaths.size === 1) {
				const p = Array.from(parentPaths)[0];
				if (this.children?.[p]) {
					baseOrder = this.children[p];
				}
			}
		}
		const orderSrc = baseOrder ?? tfiles;
		const baseIndices = new Map<TAbstractFile, number>();
		orderSrc.forEach((file, index) => {
			if (!baseIndices.has(file)) { baseIndices.set(file, index); }
		});
		const indexOfInBase = (f: TAbstractFile) => baseIndices.get(f) ?? Number.MAX_SAFE_INTEGER;

		const notes = tfiles.filter((f): f is TFile => f instanceof TFile)
			.slice()
			.sort((a, b) => {
				const d = indexOfInBase(a) - indexOfInBase(b);
				return d !== 0 ? d : a.name.localeCompare(b.name);
			});

		const remaining = new Set(notes);
		const noteSet = new Set(notes);
		const segments: TFile[][] = [];
		for (const note of notes) {
			if (!remaining.has(note)) { continue; }
			const xchain = this.get_chain_among(note, noteSet);
			const segment: TFile[] = [];
			for (const x of xchain) {
				if (remaining.has(x)) {
					segment.push(x);
					remaining.delete(x);
				}
			}
			if (segment.length === 0) {
				remaining.delete(note);
				segments.push([note]);
			} else {
				segments.push(segment);
			}
		}
		const ctfiles = segments
			.map(files => ({
				files,
				index: files.reduce((min, file) => Math.min(min, indexOfInBase(file)), Number.MAX_SAFE_INTEGER),
			}))
			.sort((a, b) => a.index - b.index || a.files[0].name.localeCompare(b.files[0].name))
			.flatMap(segment => segment.files);

		let res: TAbstractFile[] = [];
		res.push(...ctfiles);
		let canvas = res.filter((f): f is TFile => (f instanceof TFile) && (['canvas','base'].contains(f.extension)))
		res = res.filter(f => (f instanceof TFile) && (!['canvas','base'].contains(f.extension)))
		let folders = tfiles.filter(f => f instanceof TFolder);
		if (folders.length > 0) {
			let idxs = folders.map(
				(f: TFolder) => this.indexOfFolder(f, ctfiles)
			);
			res.push(...folders);
			function indexOf(f: TAbstractFile) {
				if (f instanceof TFile) {
					return res.indexOf(f);
				} else if (f instanceof TFolder) {
					return idxs[folders.indexOf(f)];
				} else {
					return -1;
				}
			}
			res = res.sort((a, b) => indexOf(a) - indexOf(b));
		}

		for (let tfile of canvas) {
			let rname = res.map(x => x instanceof TFile ? x.basename : x.name);
			let cname = tfile.basename;
			let idx = rname.indexOf(cname);
			if (idx < 0) {
				idx = rname.indexOf(cname.split('.').slice(0, -1).join('.'));
			}
			if (idx < 0) {
				res.push(tfile);
			} else {
				res.splice(idx + 1, 0, tfile);

			}
		}
		return res;
	}

	sort_tfiles_folder_first(this: NoteChain, tfiles: Array<TFile>) {
		let A = tfiles.filter(f => f instanceof TFolder).sort((a, b) => (a.name.localeCompare(b.name)));
		let B = tfiles.filter(f => f instanceof TFile);
		return this.plugin.utils.concat_array([A, B]);
	}

	sort_tfiles_by_field(this: NoteChain, tfiles: Array<TFile>, field: string) {
		let res = tfiles.sort(
			(a, b) => {
				let av = this.plugin.editor.get_frontmatter(a, field);
				let bv = this.plugin.editor.get_frontmatter(b, field);
				if (typeof (av) != typeof (bv)) {
					return 0
				}
				if (typeof (av) == 'number' && typeof (bv) == 'number') {
					return av - bv;
				}
				if (typeof (av) == 'string' && typeof (bv) == 'string') {
					let v = av.localeCompare(bv)
					return v
				}
				return 0
			}
		)
		return res;
	}

	view_sort_by_chain(this: NoteChain) {
		let view = asFileExplorerView(this.app.workspace.getLeavesOfType(
			"file-explorer"
		)[0]?.view);
		if (!view) { return; }
		view.sort?.();
		if (view.ready && view.fileItems) {
			for (let path in view.fileItems) {
				let item = view.fileItems[path];
				if (item.vChildren) {
					let files = item.vChildren._children.map((f) => f.file);
					files = this.sort_tfiles_by_chain(files);
					let children = item.vChildren._children.sort(
						(a, b) => files.indexOf(a.file) - files.indexOf(b.file)
					)
					item.vChildren.setChildren(children);
				}
			}
			view.tree?.infinityScroll?.compute()
		}
	}

	get_folder_pre_info(this: NoteChain, tfolder: TFolder): { prev: string | null; offset: number } {
		let note = this.plugin.easyapi.file.get_tfile(tfolder.path + '/' + tfolder.name + '.md');
		if (!note) {
			return {
				prev: null,
				offset: 0.0,
			};
		}
		const prevRaw = this.plugin.editor.get_frontmatter(note, 'FolderPrevNote');
		const offsetRaw = this.plugin.editor.get_frontmatter(note, 'FolderPrevNoteOffset');
		let offset = 0.0;
		if (typeof offsetRaw === 'number') {
			offset = offsetRaw;
		} else if (typeof offsetRaw === 'string') {
			const n = parseFloat(offsetRaw);
			if (!Number.isNaN(n)) offset = n;
		}
		return {
			prev: typeof prevRaw === 'string' ? prevRaw : null,
			offset,
		};
	}

	async set_folder_pre_info(this: NoteChain, tfolder: TFolder, prev: string | TFile | null, offset: number) {
		let tfile = await this.get_folder_note(tfolder);
		if (!tfile) { return; }
		let anchor = prev instanceof TFile ? prev : this.plugin.easyapi.file.get_tfile(prev);
		if (anchor) {
			await this.plugin.editor.set_multi_frontmatter(
				tfile,
				{
					"FolderPrevNote": this.plugin.easyapi.file.get_link_of_file(anchor),
					"FolderPrevNoteOffset": offset,
				}
			)
		} else {
			await this.plugin.editor.set_multi_frontmatter(
				tfile,
				{
					"FolderPrevNote": null,
					"FolderPrevNoteOffset": offset,
				}
			)
		}
	}

	async reset_offset_of_folder(this: NoteChain, tfolder: TFolder) {
		let prev = this.get_folder_pre_info(tfolder);
		if (prev.offset == null) {
			return;
		}

		let tfolders = tfolder.parent?.children.filter((x: TAbstractFile) => x instanceof TFolder);
		let folders: TFolder[] = [];
		if (tfolders) {
			for (let x of tfolders) {
				if (!(x instanceof TFolder)) continue;
				let info = this.get_folder_pre_info(x);
				if (info.prev == prev.prev) {
					folders.push(x);
				}
			}
		}
		folders = folders.sort((a, b) => {
			let ainfo = this.get_folder_pre_info(a);
			let binfo = this.get_folder_pre_info(b);
			return ainfo.offset - binfo.offset;
		});

		if (folders.length == 0) { return }

		let base = Math.pow(0.1, Math.ceil(Math.log10(folders.length + 1)) + 1);
		let offset = 0.5 - base;
		for (let folder of folders) {
			offset = offset + base;
			await this.set_folder_pre_info(folder, prev.prev, offset);
		}
	}

	async get_folder_note(this: NoteChain, tfolder: TFolder, create = true) {
		let note = this.plugin.easyapi.file.get_tfile(tfolder.path + '/' + tfolder.name + '.md');
		if (!note && create) {
			note = await this.app.vault.create(tfolder.path + '/' + tfolder.name + '.md', '');
		}
		return note;
	}

	async move_folder_as_next_note(this: NoteChain, tfolder: TFolder, anchor: TFolder | TFile) {
		if (anchor instanceof TFolder) {
			let prev = this.get_folder_pre_info(anchor);
			await this.set_folder_pre_info(tfolder, prev.prev, prev.offset * 1.001);
		} else if (anchor instanceof TFile) {
			let offsets: number[] = [];
			let tfolders = tfolder.parent?.children.filter((x: TAbstractFile) => x instanceof TFolder && x != tfolder);
			if (tfolders) {
				for (let x of tfolders) {
					if (!(x instanceof TFolder)) continue;
					let info = this.get_folder_pre_info(x);
					if (info.prev && this.plugin.easyapi.file.get_tfile(info.prev) == anchor) {
						offsets.push(info.offset);
					}
				}
			}
			if (offsets.length == 0) {
				await this.set_folder_pre_info(tfolder, anchor, 0.5);
			} else {
				await this.set_folder_pre_info(tfolder, anchor, Math.min(...offsets) * 1.001)
			}
		}
		await this.reset_offset_of_folder(tfolder);
	}

}
