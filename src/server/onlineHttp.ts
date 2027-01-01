import { App, TFile, TFolder } from 'obsidian';
import { HttpBodyTooLargeError, readHttpBody, readHttpBodyBuffer } from './httpUtil';
import { ONLINE_PAGE_HTML } from './onlinePageHtml';
import { injectHtmlBase, isHtmlExtension, OnlineVaultMediaService, queryString } from './onlineVaultMedia';
import { OnlineMarkdownRenderService } from './onlineMarkdownRender';
import { updateOnlineTask } from './onlineTasks';
import type { HttpReq, HttpRes, ParsedReqUrl } from '../http-types';
import { parseJsonRecord } from '../http-types';
import { getBacklinksForFile, noteChainPlugin, obsidianApp } from '../obsidian-app';
import { errorMessage, isRecord, isThenable } from '../ts-helpers';

type MockTextarea = {
	value: string;
	style: Record<string, string>;
	focus: () => void;
	select: () => void;
};

function createMockTextarea(initial: string): { area: MockTextarea; getValue: () => string } {
	let val = initial;
	const area: MockTextarea = {
		get value() {
			return val;
		},
		set value(v: string) {
			val = String(v);
		},
		style: {},
		focus: () => {},
		select: () => {},
	};
	return { area, getValue: () => val };
}

/** /online 与 /online/api/* 路由处理（页面、笔记 CRUD、textarea 按钮、渲染委托） */
export class OnlineHttpHandlers {
    private vault: OnlineVaultMediaService;
    private render: OnlineMarkdownRenderService;

    constructor(private app: App) {
        this.vault = new OnlineVaultMediaService(app);
        this.render = new OnlineMarkdownRenderService(app, this.vault);
    }

    async handleOnlinePage(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        const filename = queryString(parsedUrl, 'filename');
        const htmlFile = filename ? this.vault.resolveOnlineHtmlFile(filename) : null;
        if (htmlFile) {
            try {
                const raw = await this.app.vault.read(htmlFile);
                const html = injectHtmlBase(raw, this.vault.onlineVaultBaseHref(htmlFile.path));
                res.writeHead(200, {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'no-cache',
                });
                res.end(html);
            } catch (error: unknown) {
                res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end(errorMessage(error) || 'read failed');
            }
            return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(ONLINE_PAGE_HTML);
    }

    /** `/online/vault/<库内路径>`：给静态 HTML 的相对 css/js/图片用 */
    async handleOnlineVaultStatic(res: HttpRes, parsedUrl: ParsedReqUrl) {
        return this.vault.handleOnlineVaultStatic(res, parsedUrl);
    }

    /** `/online/api/fs?path=`：静态 HTML 通过 easyapi.fs 读本机文件 */
    async handleOnlineFs(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        return this.vault.handleOnlineFs(req, res, parsedUrl);
    }

    /** 与 easyapi.file.get_tfile 一致：标题、basename、部分路径、[[链接]] 等均可解析为 vault 路径 */
    async handleOnlineResolveNote(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            let nameRaw = parsedUrl.query && (parsedUrl.query.name as string | undefined);
            let name = (nameRaw || '').trim();
            if (!name) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'name query parameter is required' }));
                return;
            }
            let nc = noteChainPlugin(this.app);
            if (!nc?.easyapi?.file?.get_tfile) {
                res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'note-chain plugin not available' }));
                return;
            }
            let tfile = nc.easyapi.file.get_tfile(name, true);
            if (!tfile || !(tfile instanceof TFile) || tfile.extension !== 'md') {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Note not found' }));
                return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ path: tfile.path, basename: tfile.basename }));
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'resolve-note failed' }));
        }
    }

    handleOnlineFolder(res: HttpRes, parsedUrl: ParsedReqUrl) {
        const path = queryString(parsedUrl, 'path') || '/';
        const folder = this.app.vault.getFolderByPath(path);
        const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
        if (!folder) {
            res.writeHead(404, headers);
            res.end(JSON.stringify({ error: '找不到目录' }));
            return;
        }
        const folders: { path: string; name: string }[] = [];
        const notes: { path: string; basename: string; html?: true }[] = [];
        for (const child of folder.children) {
            if (child instanceof TFolder) {
                folders.push({ path: child.path, name: child.name });
            } else if (child instanceof TFile) {
                const html = isHtmlExtension(child.extension);
                if (child.extension === 'md' || html) {
                    notes.push({ path: child.path, basename: child.basename, ...(html ? { html: true } : {}) });
                }
            }
        }
        const order = new Intl.Collator('zh-CN', { numeric: true });
        folders.sort((a, b) => order.compare(a.name, b.name) || order.compare(a.path, b.path));
        const chainOrder = noteChainPlugin(this.app)?.chain?.children[folder.path] ?? [];
        const ranks = new Map(chainOrder.map((child, index) => [child.path, index]));
        const rank = (path: string) => ranks.get(path) ?? Number.MAX_SAFE_INTEGER;
        notes.sort((a, b) => rank(a.path) - rank(b.path)
            || order.compare(a.basename, b.basename) || order.compare(a.path, b.path));
        res.writeHead(200, headers);
        res.end(JSON.stringify({ path: folder.path, parent: folder.parent?.path ?? null, folders, results: notes }));
    }

    handleOnlineGraph(res: HttpRes, parsedUrl: ParsedReqUrl) {
        const file = this.vault.resolveOnlineMarkdownFile(queryString(parsedUrl, 'path'));
        const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
        if (!file) {
            res.writeHead(404, headers);
            res.end(JSON.stringify({ error: '找不到笔记' }));
            return;
        }
        const links = this.app.metadataCache.resolvedLinks;
        const backlinks = getBacklinksForFile(this.app, file)?.data;
        const inbound = backlinks
            ? Array.from(backlinks, ([path]) => path)
            : Object.keys(links).filter(source => links[source][file.path] > 0);
        const outbound = Object.keys(links[file.path] ?? {});
        const order = new Intl.Collator('zh-CN', { numeric: true });
        const nodes = (paths: string[]) => Array.from(new Set(paths))
            .map(path => this.app.vault.getFileByPath(path))
            .filter((note): note is TFile => note?.extension === 'md')
            .map(note => ({ path: note.path, basename: note.basename }))
            .sort((a, b) => order.compare(a.basename, b.basename) || order.compare(a.path, b.path));
        res.writeHead(200, headers);
        res.end(JSON.stringify({
            note: { path: file.path, basename: file.basename },
            inbound: nodes(inbound),
            outbound: nodes(outbound),
        }));
    }

    handleOnlineRandomNote(res: HttpRes) {
        const files = this.app.vault.getMarkdownFiles();
        const file = files[Math.floor(Math.random() * files.length)];
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ path: file?.path ?? null }));
    }

    async handleOnlineSearch(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            const term = queryString(parsedUrl, 'q').trim().toLowerCase();
            if (!term && queryString(parsedUrl, 'recent') !== '1') {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ results: [] }));
                return;
            }
            const files = term ? this.app.vault.getFiles() : this.app.vault.getMarkdownFiles();
            let hits: { path: string; basename: string; html?: true }[] = [];
            for (const file of files) {
                const html = isHtmlExtension(file.extension);
                if (file.extension !== 'md' && !html) continue;
                if (!term || file.path.toLowerCase().includes(term)) {
                    hits.push({ path: file.path, basename: file.basename, ...(html ? { html: true } : {}) });
                }
            }
            if (term) {
                const rank = (item: { basename: string; path: string }) => {
                    const base = item.basename.toLowerCase();
                    if (base === term || item.path.split('/').pop()?.toLowerCase() === term) return 0;
                    if (base.startsWith(term)) return 1;
                    return base.includes(term) ? 2 : 3;
                };
                hits.sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path));
            } else {
                const modified = new Map(files.map(file => [file.path, file.stat.mtime]));
                hits.sort((a, b) => (modified.get(b.path) ?? 0) - (modified.get(a.path) ?? 0) || a.path.localeCompare(b.path));
            }
            let limit = term ? 100 : 30;
            if (hits.length > limit) {
                hits = hits.slice(0, limit);
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ results: hits }));
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'search failed' }));
        }
    }

    async handleOnlineMedia(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        return this.vault.handleOnlineMedia(req, res, parsedUrl);
    }

    /** 与 NCTextarea 按钮逻辑对齐：命令 / get_str_func / templater 文件（Online 浏览器端交互） */
    async handleOnlineTextareaExec(req: HttpReq, res: HttpRes) {
        try {
            let body = await readHttpBody(req);
            const data = parseJsonRecord(body);
            if (!data) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Invalid JSON body' }));
                return;
            }
            let pathNorm = this.vault.normalizeOnlineVaultPath(typeof data.path === 'string' ? data.path : undefined);
            if (!pathNorm) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Invalid path' }));
                return;
            }
            let sourceFile = this.vault.resolveOnlineMarkdownFile(typeof data.path === 'string' ? data.path : undefined);
            if (!sourceFile) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Note not found' }));
                return;
            }
            let fname = String(data.fname || '').trim();
            if (!fname) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'fname required' }));
                return;
            }
            let nc = noteChainPlugin(this.app);
            if (!nc) {
                res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'note-chain plugin not available' }));
                return;
            }
            let textareaValue =
                data.textareaValue === undefined || data.textareaValue === null
                    ? ''
                    : String(data.textareaValue);
            let source = typeof data.source === 'string' ? data.source : '';
            let params = data.params;
            let pe =
                isRecord(params) && isRecord(params.extra)
                    ? { ...params.extra }
                    : {};
            let reFlat = isRecord(data.extra) ? { ...data.extra } : {};
            let flatAddon: Record<string, unknown> = { ...pe, ...reFlat, from_online: true };
            let fifthArg =
                isRecord(params)
                    ? { ...params, ...flatAddon }
                    : params !== undefined && params !== null
                      ? { params, ...flatAddon }
                      : { ...flatAddon };

            let cmd = obsidianApp(this.app).commands?.findCommand?.(fname);
            if (cmd) {
                void obsidianApp(this.app).commands.executeCommandById(fname);
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: true }));
                return;
            }

            const taMethod = (nc.textarea as unknown as Record<string, unknown>)[fname];
            if (typeof taMethod === 'function') {
                const mock = createMockTextarea(textareaValue);
                const mockEl: Record<string, unknown> = {};
                const mockCtx = { sourcePath: sourceFile.path };
                const ret = taMethod.call(nc.textarea, mock.area, source, mockEl, mockCtx, fifthArg);
                if (isThenable(ret)) {
                    await ret;
                }
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: true, newValue: mock.getValue() }));
                return;
            }

            let ufunc = await nc.utils.get_script_func(this.app, fname);
            if (typeof ufunc === 'function') {
                const mock = createMockTextarea(textareaValue);
                const mockEl: Record<string, unknown> = {};
                const mockCtx = { sourcePath: sourceFile.path };
                const ret = ufunc(mock.area, source, mockEl, mockCtx, fifthArg);
                if (isThenable(ret)) {
                    await ret;
                }
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ ok: true, newValue: mock.getValue() }));
                return;
            }

            let tfile = nc.easyapi.file.get_tfile(fname);
            if (tfile) {
                let tplTags = nc.settings?.notechain?.tpl_tags_folder;
                let tagInTplFolder = (tag: string): boolean => {
                    if (!tplTags) {
                        return false;
                    }
                    if (typeof tplTags === 'string') {
                        let lines = tplTags
                            .trim()
                            .split(/\n/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                        return lines.indexOf(tag) >= 0;
                    }
                    return false;
                };
                let tags = nc.easyapi.file
                    .get_tags(tfile)
                    .map((x: string) => x.slice(1))
                    .filter((x: string) => tagInTplFolder(x));
                if (tags.length > 0) {
                    const mock = createMockTextarea(textareaValue);
                    const tplExtra: Record<string, unknown> = {
                        area: mock.area,
                        source: source,
                        el: {},
                        ctx: { sourcePath: sourceFile.path },
                        params: params,
                        ...flatAddon,
                    };
                    Object.defineProperty(tplExtra, 'textareaValue', {
                        configurable: true,
                        enumerable: true,
                        get() {
                            return mock.getValue();
                        },
                        set(v: string) {
                            mock.area.value = String(v);
                        },
                    });
                    Object.defineProperty(tplExtra, 'text', {
                        configurable: true,
                        enumerable: true,
                        get() {
                            return mock.getValue();
                        },
                        set(v: string) {
                            mock.area.value = String(v);
                        },
                    });
                    // Online 需在 #msg 展示「解析结果」：extract=true 只跑 <%* %> / 围栏块，块返回值常为 ''。
                    // extract=false 对去 frontmatter 后的全文做一次 parse，得到与阅读视图一致的拼接输出。
                    let tplBlocks = await nc.easyapi.tpl.parse_templater(fname, false, tplExtra);
                    let tplResult = Array.isArray(tplBlocks)
                        ? tplBlocks.map((item: unknown) => {
                              if (item == null) return '';
                              if (typeof item === 'string') return item;
                              try {
                                  return JSON.stringify(item);
                              } catch {
                                  return String(item);
                              }
                          })
                        : [];
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ ok: true, newValue: mock.getValue(), tplResult }));
                    return;
                }
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(
                    JSON.stringify({
                        ok: false,
                        notice: '该文件需在 Obsidian 内打开（无 templater 标签）',
                    }),
                );
                return;
            }

            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Unknown button target: ' + fname }));
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'textarea-exec failed' }));
        }
    }

    async handleOnlineNoteGet(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            let pathParam = parsedUrl.query && (parsedUrl.query.path as string | undefined);
            let file = this.vault.resolveOnlineMarkdownFile(pathParam);
            if (!file) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Note not found or not a markdown file' }));
                return;
            }
            let content = await this.app.vault.read(file);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(
                JSON.stringify({
                    path: file.path,
                    basename: file.basename,
                    content,
                }),
            );
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'read failed' }));
        }
    }

    async handleOnlineNoteCreate(req: HttpReq, res: HttpRes) {
        const reply = (status: number, data: Record<string, string>) => {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(data));
        };
        let path = '';
        try {
            const data = parseJsonRecord(await readHttpBody(req));
            const name = typeof data?.name === 'string' ? data.name.trim().replace(/\.md$/i, '') : '';
            const folderPath = typeof data?.folder === 'string' ? data.folder.trim() : '';
            if (!name || /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(name) ||
                /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) {
                reply(400, { error: '请输入有效的笔记名称，名称不能包含路径或文件名保留字符。' });
                return;
            }
            const folder = !folderPath || folderPath === '/'
                ? this.app.vault.getRoot()
                : this.app.vault.getFolderByPath(folderPath);
            if (!folder) {
                reply(404, { error: '目标目录不存在。' });
                return;
            }
            path = (folder.isRoot() ? '' : folder.path + '/') + name + '.md';
            if (this.app.vault.getAbstractFileByPath(path)) {
                reply(409, { error: '此目录下已有同名文件。' });
                return;
            }
            const file = await this.app.vault.create(path, '');
            reply(201, { path: file.path, basename: file.basename });
        } catch (error: unknown) {
            if (path && this.app.vault.getAbstractFileByPath(path)) {
                reply(409, { error: '此目录下已有同名文件。' });
            } else {
                reply(500, { error: errorMessage(error) || '新建笔记失败。' });
            }
        }
    }

    async handleOnlineAttachmentUpload(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        const reply = (status: number, data: Record<string, string>) => {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(data));
        };
        try {
            const origin = req.headers.origin;
            const fetchSite = req.headers['sec-fetch-site'];
            if (typeof origin === 'string' && (origin === 'null' || new URL(origin).host !== req.headers.host) ||
                typeof fetchSite === 'string' && fetchSite !== 'same-origin') {
                reply(403, { error: '请从 Online 编辑器上传附件。' });
                return;
            }
            const source = this.vault.resolveOnlineMarkdownFile(queryString(parsedUrl, 'path'));
            if (!source) {
                reply(404, { error: '找不到正在编辑的笔记。' });
                return;
            }
            let name = queryString(parsedUrl, 'name').trim()
                .replace(/[<>:"/\\|?*#[\]^\x00-\x1f]/g, '_').replace(/^\.+|[. ]+$/g, '');
            if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) name = '_' + name;
            if (!name || /\.(?:html?|xhtml|mhtml?|svgz?|xml|xsl|js|mjs|css)$/i.test(name)) {
                reply(400, { error: '此文件名或文件类型不适合 Online 附件上传。' });
                return;
            }
            const bytes = await readHttpBodyBuffer(req, 64 * 1024 * 1024);
            const path = await this.app.fileManager.getAvailablePathForAttachment(name, source.path);
            const binary = new Uint8Array(bytes);
            const file = await this.app.vault.createBinary(path, binary.buffer);
            const link = this.app.fileManager.generateMarkdownLink(file, source.path);
            const image = /^(?:png|jpe?g|gif|webp|bmp|avif|ico)$/i.test(file.extension);
            reply(201, { path: file.path, markdown: image ? '!' + link : link });
        } catch (error: unknown) {
            if (error instanceof HttpBodyTooLargeError) reply(413, { error: '单个附件不能超过 64 MB。' });
            else reply(500, { error: errorMessage(error) || '附件上传失败。' });
        }
    }

    async handleOnlineTaskSave(req: HttpReq, res: HttpRes) {
        const reply = (status: number, data: Record<string, string>) => {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(data));
        };
        const conflict = new Error('笔记内容已变化，请刷新后再勾选任务。');
        try {
            const data = parseJsonRecord(await readHttpBody(req));
            if (!data || typeof data.path !== 'string' || typeof data.baseContent !== 'string' ||
                typeof data.line !== 'number' || !Number.isSafeInteger(data.line) || data.line < 0 ||
                typeof data.checked !== 'boolean') {
                reply(400, { error: '任务更新参数无效。' });
                return;
            }
            const file = this.vault.resolveOnlineMarkdownFile(data.path);
            if (!file) {
                reply(404, { error: '找不到任务所属的笔记。' });
                return;
            }
            const { baseContent, line, checked } = data;
            const content = await this.app.vault.process(file, (latest) => {
                if (latest !== baseContent) throw conflict;
                const updated = updateOnlineTask(latest, line, checked);
                if (updated === null) throw conflict;
                return updated;
            });
            reply(200, { content });
        } catch (error: unknown) {
            if (error === conflict) reply(409, { error: conflict.message });
            else reply(500, { error: errorMessage(error) || '任务保存失败。' });
        }
    }

    async handleOnlineNoteSave(req: HttpReq, res: HttpRes) {
        try {
            let body = await readHttpBody(req);
            const data = parseJsonRecord(body);
            if (!data) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Invalid JSON body' }));
                return;
            }
            let file = this.vault.resolveOnlineMarkdownFile(typeof data.path === 'string' ? data.path : undefined);
            if (!file) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Note not found or not a markdown file' }));
                return;
            }
            let content = typeof data.content === 'string' ? data.content : '';
            const baseContent = data.baseContent;
            if (typeof baseContent === 'string') {
                const conflict = new Error('Note changed');
                try {
                    await this.app.vault.process(file, (latest) => {
                        if (latest !== baseContent && latest !== content) throw conflict;
                        return content;
                    });
                } catch (error) {
                    if (error !== conflict) throw error;
                    res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ error: '笔记已在别处修改。你的草稿仍在，请先核对当前版本。' }));
                    return;
                }
            } else {
                await this.app.vault.modify(file, content);
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true, path: file.path }));
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'save failed' }));
        }
    }

    async handleOnlineRender(req: HttpReq, res: HttpRes) {
        return this.render.handleOnlineRender(req, res);
    }

    /** 解析 [[wikilink]] / 内部链接，供浏览器内跳转 */
    async handleOnlineResolveLink(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            let fromRaw = parsedUrl.query && (parsedUrl.query.from as string | undefined);
            let toRaw = parsedUrl.query && (parsedUrl.query.to as string | undefined);
            let from = this.vault.normalizeOnlineVaultPath(fromRaw);
            let to = (toRaw || '').trim();
            if (!from || !to) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'from and to are required' }));
                return;
            }
            const separator = to.indexOf('#');
            const target = separator < 0 ? to : to.slice(0, separator).trim();
            const heading = separator < 0 ? '' : to.slice(separator + 1);
            const dest = target
                ? this.app.metadataCache.getFirstLinkpathDest(target, from)
                : this.vault.resolveOnlineMarkdownFile(from);
            if (!dest || !(dest instanceof TFile) || dest.extension !== 'md') {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Linked note not found' }));
                return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ path: dest.path, basename: dest.basename, heading }));
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: errorMessage(error) || 'resolve failed' }));
        }
    }
}
