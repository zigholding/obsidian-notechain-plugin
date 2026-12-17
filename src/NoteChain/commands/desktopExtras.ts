import {
	Notice,
	TFile,
} from 'obsidian';

import type NoteChainPlugin from '../../plugin';
import { isMobileApp, obsidianApp, desktopNode, type WebviewerInternalPlugin, type NodeFsModule } from '../../obsidian-app';
import { errorMessage } from '../../ts-helpers';

export function isOnlineHtmlFile(file: TFile | null): file is TFile {
	if (!file) return false;
	const ext = file.extension.toLowerCase();
	return ext === 'html' || ext === 'htm';
}

/** 没有另一份同名 HTML 时用文件名，否则用库内路径。 */
function onlineHtmlFilename(plugin: NoteChainPlugin, file: TFile): string {
	const name = file.name.toLowerCase();
	let same = 0;
	for (const item of plugin.app.vault.getFiles()) {
		if (item.name.toLowerCase() !== name || !isOnlineHtmlFile(item)) continue;
		same += 1;
		if (same > 1) return file.path;
	}
	return file.name;
}

/** 用本机 HTTP 打开 `/online?filename=`。Web Viewer 优先，否则用笔记页面。 */
export async function openHtmlInOnline(plugin: NoteChainPlugin, file: TFile): Promise<void> {
	if (!plugin.httpServer?.isHttpRunning()) {
		new Notice(plugin.strings.cmd_open_oldbuddy_http_off);
		return;
	}
	const filename = onlineHtmlFilename(plugin, file);
	const url = `${plugin.httpServer.getHttpBaseUrl()}/online?filename=${encodeURIComponent(filename)}`;
	const wv = obsidianApp(plugin.app).internalPlugins?.getEnabledPluginById?.('webviewer') as
		WebviewerInternalPlugin | undefined;
	if (wv?.openUrl) {
		await wv.openUrl(url, true);
		return;
	}
	await plugin.chain.open_note_in_view(url);
}

export const cmd_open_oldbuddy = (plugin: NoteChainPlugin) => ({
	id: 'open-oldbuddy-webviewer',
	name: plugin.strings.cmd_open_oldbuddy,
	icon: 'message-square',
	callback: async () => {
		if (!plugin.httpServer?.isHttpRunning()) {
			new Notice(plugin.strings.cmd_open_oldbuddy_http_off);
			return;
		}
		const url = plugin.httpServer.getObsidianOldBuddyUrl();
		const wv = obsidianApp(plugin.app).internalPlugins?.getEnabledPluginById?.('webviewer') as
			WebviewerInternalPlugin | undefined;
		if (wv?.openUrl) {
			await wv.openUrl(url, true);
			return;
		}
		await plugin.chain.open_note_in_view(url);
	},
});

export const cmd_open_html_online = (plugin: NoteChainPlugin) => ({
	id: 'open-html-online',
	name: plugin.strings.cmd_open_html_online,
	icon: 'globe',
	checkCallback: (checking: boolean) => {
		const file = plugin.app.workspace.getActiveFile();
		if (!isOnlineHtmlFile(file)) return false;
		if (checking) return true;
		void openHtmlInOnline(plugin, file);
		return true;
	},
});

export const cmd_generate_mcp_skill = (plugin: NoteChainPlugin) => ({
	id: 'generate-mcp-skill',
	name: 'Generate MCP Agent Skill (SKILL.md)',
	icon: 'file-code',
	callback: async () => {
		if (!plugin.httpServer) {
			new Notice('HTTP Server not initialized');
			return;
		}
		if (isMobileApp(plugin.app)) {
			new Notice('Save to computer is only available on desktop');
			return;
		}
		const baseUrl = plugin.httpServer.getBaseUrl(plugin.settings.notechain.httpServerHost);
		const content = await plugin.httpServer.getMCPSkillMarkdownAsync(baseUrl);
		try {
			const electron = desktopNode<{ remote?: { dialog?: { showSaveDialog: (opts: Record<string, unknown>) => Promise<{ canceled?: boolean; filePath?: string }> } } }>('electron');
			const dialog = electron?.remote?.dialog;
			if (!dialog) throw new Error('electron dialog unavailable');
			const result = await dialog.showSaveDialog({
				title: 'Save MCP Agent Skill (SKILL.md)',
				defaultPath: 'SKILL.md',
				filters: [
					{ name: 'Markdown', extensions: ['md'] },
					{ name: 'All Files', extensions: ['*'] }
				]
			});
			if (result.canceled || !result.filePath) return;
			const fs = desktopNode<NodeFsModule>('fs');
			if (!fs) throw new Error('fs unavailable');
			fs.writeFileSync(result.filePath, content, 'utf8');
			new Notice(`SKILL.md saved to ${result.filePath}`);
		} catch (e: unknown) {
			new Notice('Failed to save SKILL.md: ' + errorMessage(e));
		}
	}
});

