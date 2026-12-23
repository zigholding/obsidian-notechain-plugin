import { TFile } from 'obsidian';

import type NoteChainPlugin from '../plugin';

/**
 * Multi-select: insert sorted notes after a chosen anchor.
 * Shared by Insert-node command and File menu "Move as next notes".
 */
export async function moveSelectedNotesAsNext(
	plugin: NoteChainPlugin,
	tfiles: TFile[],
	opts?: {
		/** File menu aligns confluence tab; command multi-path does not. */
		alignConfluenceTab?: boolean;
	}
): Promise<boolean> {
	if (!tfiles || tfiles.length < 2) { return false; }

	tfiles = plugin.chain.sort_tfiles_by_chain(tfiles) as TFile[];
	let notes = plugin.easyapi.file.get_all_tfiles();
	notes = notes.filter((x: TFile) => !tfiles.contains(x));
	const anchor = await plugin.chain.sugguster_note(notes);
	if (!anchor) { return false; }

	return plugin.chain.chain_set_next_files(tfiles, anchor, true, opts?.alignConfluenceTab ?? false);
}
