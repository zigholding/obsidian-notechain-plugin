import { App, TFile, normalizePath } from 'obsidian';
import type { HttpReq, HttpRes, ParsedReqUrl } from '../http-types';
import { noteChainPlugin, vaultAdapter } from '../obsidian-app';
import { errorMessage } from '../ts-helpers';

export class OnlineVaultMediaService {
    constructor(private app: App) {}

    /** 在线页：仅允许 vault 相对路径，拒绝明显越界 */
    normalizeOnlineVaultPath(raw: string | undefined): string | null {
        if (!raw || typeof raw !== 'string') {
            return null;
        }
        let p = raw.replace(/\\/g, '/').trim();
        if (p.includes('..')) {
            return null;
        }
        while (p.startsWith('/')) {
            p = p.slice(1);
        }
        return p.length ? p : null;
    }

    resolveOnlineMarkdownFile(pathParam: string | undefined): TFile | null {
        let p = this.normalizeOnlineVaultPath(pathParam);
        if (!p) {
            return null;
        }
        let abs = this.app.vault.getAbstractFileByPath(p);
        if (!abs || !(abs instanceof TFile)) {
            return null;
        }
        if (abs.extension !== 'md') {
            return null;
        }
        return abs;
    }

    private getVaultRootAbsNorm(): string | null {
        let adapter = vaultAdapter(this.app);
        let getFullPath = adapter.getFullPath;
        if (typeof getFullPath !== 'function') {
            return null;
        }
        for (let key of ['.', '']) {
            try {
                let abs = getFullPath.call(adapter, key);
                if (abs && typeof abs === 'string') {
                    return abs.replace(/\\/g, '/');
                }
            } catch {
                // try next
            }
        }
        return null;
    }

    private absPathToVaultRel(fsPathRaw: string): string | null {
        let fsPath = fsPathRaw.replace(/\\/g, '/').trim();
        let root = this.getVaultRootAbsNorm();
        if (!root) {
            return null;
        }
        let lowerRoot = root.toLowerCase();
        let lowerPath = fsPath.toLowerCase();
        if (!lowerPath.startsWith(lowerRoot)) {
            return null;
        }
        let rest = fsPath.slice(root.length).replace(/^\/+/, '');
        if (!rest.length || rest.includes('..')) {
            return null;
        }
        let f = this.app.vault.getAbstractFileByPath(rest);
        return f instanceof TFile ? rest : null;
    }

    private joinMediaPathFromSource(sourcePath: string, href: string): string | null {
        let h = href.trim();
        if (!h.length) {
            return null;
        }
        if (/^[a-z][a-z0-9+.-]*:\/\//i.test(h)) {
            return null;
        }
        let dir = '';
        if (sourcePath.includes('/')) {
            dir = sourcePath.slice(0, sourcePath.lastIndexOf('/'));
        }
        let joined = dir.length ? normalizePath(dir + '/' + h) : normalizePath(h);
        joined = joined.replace(/\\/g, '/');
        let norm = this.normalizeOnlineVaultPath(joined);
        if (!norm) {
            return null;
        }
        let f = this.app.vault.getAbstractFileByPath(norm);
        return f instanceof TFile ? norm : null;
    }

    /**
     * Obsidian 资源 URL 带缓存参数：`app://<库 id>/<绝对路径>?mtime`。
     * 查询串留在路径上时，对不上库内文件，在线页就会继续用浏览器打不开的 app://。
     */
    private stripResourceQuery(raw: string): string {
        const cut = raw.indexOf('?');
        return cut >= 0 ? raw.slice(0, cut) : raw;
    }

    /** 嵌入的 `src` / `alt` 是维基链接目标（可带 `#` 或 `|宽`），不是 app:// */
    private resolveWikilinkMedia(link: string, sourcePath: string): string | null {
        let name = link.trim();
        if (!name || /^[a-z][a-z0-9+.-]*:/i.test(name)) {
            return null;
        }
        const hash = name.indexOf('#');
        if (hash >= 0) {
            name = name.slice(0, hash);
        }
        const pipe = name.indexOf('|');
        if (pipe >= 0) {
            name = name.slice(0, pipe);
        }
        name = name.trim();
        if (!name) {
            return null;
        }
        const dest = this.app.metadataCache.getFirstLinkpathDest(name, sourcePath);
        if (dest instanceof TFile) {
            return dest.path;
        }
        const norm = this.normalizeOnlineVaultPath(name.replace(/\\/g, '/'));
        if (!norm) {
            return null;
        }
        const abs = this.app.vault.getAbstractFileByPath(norm);
        return abs instanceof TFile ? norm : null;
    }

    private embedLinkHint(node: Element): string | null {
        const embed = node.closest('.internal-embed');
        if (embed) {
            const src = embed.getAttribute('src');
            if (src && src.trim()) {
                return src.trim();
            }
        }
        const alt = node.getAttribute('alt');
        return alt && alt.trim() ? alt.trim() : null;
    }

    private resolveDisplayedMediaSrc(src: string, sourcePath: string, node: Element): string | null {
        const via = this.resolveSrcToVaultPathForOnline(src, sourcePath);
        if (via) {
            return via;
        }
        if (/^https?:/i.test(src.trim())) {
            return null;
        }
        if (/^(data|blob):/i.test(src.trim()) || src.startsWith('/online/api/media?')) {
            return null;
        }
        const hint = this.embedLinkHint(node);
        if (hint) {
            const path = this.resolveWikilinkMedia(hint, sourcePath);
            if (path) return path;
        }
        let link = this.stripResourceQuery(src);
        try {
            link = decodeURIComponent(link);
        } catch {
            // Obsidian 也可能直接输出含百分号的文件名。
        }
        return this.resolveWikilinkMedia(link, sourcePath);
    }

    /** app://…、file://… 转为 vault 相对路径 */
    private resolveSpecialUrlToVaultPath(raw: string): string | null {
        let s = this.stripResourceQuery(raw.trim());
        try {
            s = decodeURIComponent(s);
        } catch {
            // keep
        }
        if (!s.length) {
            return null;
        }
        if (/^app:\/\/local\//i.test(s)) {
            let tail = s.slice('app://local/'.length);
            try {
                tail = decodeURIComponent(tail.replace(/\+/g, '%20'));
            } catch {
                // keep
            }
            let fsNorm = tail.replace(/\\/g, '/');
            return this.absPathToVaultRel(fsNorm);
        }
        let mHost = s.match(/^app:\/\/[^/]+\/(.+)$/i);
        if (mHost) {
            let rest = mHost[1];
            try {
                rest = decodeURIComponent(rest.replace(/\+/g, '%20'));
            } catch {
                // keep
            }
            rest = rest.replace(/\\/g, '/').replace(/^\/+/, '');
            if (!rest.includes('..')) {
                let f = this.app.vault.getAbstractFileByPath(rest);
                if (f instanceof TFile) {
                    return rest;
                }
                let byAbs = this.absPathToVaultRel(rest);
                if (byAbs) {
                    return byAbs;
                }
            }
        }
        if (/^file:\/\//i.test(s)) {
            let p = s.replace(/^file:\/\//i, '');
            if (p.startsWith('///')) {
                p = p.slice(2);
            } else if (p.startsWith('//')) {
                p = p.slice(1);
            }
            try {
                p = decodeURIComponent(p);
            } catch {
                // keep
            }
            let fsNorm = p.replace(/\\/g, '/');
            return this.absPathToVaultRel(fsNorm);
        }
        return null;
    }

    private resolveSrcToVaultPathForOnline(src: string, sourcePath: string): string | null {
        if (!src.trim().length || src.includes('/online/api/media?')) {
            return null;
        }
        let decoded = src.trim();
        try {
            decoded = decodeURIComponent(decoded);
        } catch {
            // keep
        }
        if (/^(app|file):/i.test(decoded)) {
            return this.resolveSpecialUrlToVaultPath(decoded);
        }
        if (/^https?:\/\//i.test(decoded)) {
            return null;
        }
        let rel = this.joinMediaPathFromSource(sourcePath, decoded);
        if (rel) {
            return rel;
        }
        let only = this.normalizeOnlineVaultPath(decoded.replace(/\\/g, '/'));
        if (only) {
            let f = this.app.vault.getAbstractFileByPath(only);
            if (f instanceof TFile) {
                return only;
            }
        }
        return null;
    }

    rewriteOnlinePreviewHtml(html: string, sourcePath: string): string {
        if (!html.length) {
            return html;
        }
        let wrap = createDiv();
        wrap.append(...Array.from(new DOMParser().parseFromString(html, 'text/html').body.childNodes));
        wrap.querySelectorAll('[data-nc-task-source]').forEach((marker) => {
            const item = marker.closest('li.task-list-item');
            const line = marker.getAttribute('data-nc-task-source');
            if (item && line && /^\d+$/.test(line)) {
                const checkbox = Array.from(item.querySelectorAll('input.task-list-item-checkbox'))
                    .find((input) => input.closest('li.task-list-item') === item);
                checkbox?.setAttribute('data-nc-task-line', line);
            }
            marker.remove();
        });
        wrap.querySelectorAll('[data-nc-preview-path]').forEach((node) => node.removeAttribute('data-nc-preview-path'));
        const linkTargets = new Map<string, TFile | null>();
        wrap.querySelectorAll('a.internal-link[href]').forEach((anchor) => {
            const href = anchor.getAttribute('data-href') || anchor.getAttribute('href');
            if (!href) return;
            const target = href.split('#')[0].trim();
            if (!linkTargets.has(target)) {
                const file = target
                    ? this.app.metadataCache.getFirstLinkpathDest(target, sourcePath)
                    : this.resolveOnlineMarkdownFile(sourcePath);
                linkTargets.set(target, file instanceof TFile ? file : null);
            }
            const file = linkTargets.get(target);
            if (!file) return;
            if (file.extension === 'md') {
                anchor.setAttribute('data-nc-preview-path', file.path);
            } else if (!isHtmlExtension(file.extension)) {
                anchor.setAttribute('href', '/online/api/media?download=1&path=' + encodeURIComponent(file.path));
                anchor.setAttribute('download', file.name);
                anchor.classList.remove('internal-link');
            }
        });
        wrap.querySelectorAll<HTMLElement>('div.callout.is-collapsible').forEach((callout) => {
            const title = callout.querySelector(':scope > .callout-title');
            if (!title) return;

            // Obsidian 的点击处理器不会随 HTML 序列化，改用浏览器原生折叠。
            const details = wrap.ownerDocument.createElement('details');
            const summary = wrap.ownerDocument.createElement('summary');
            for (const attr of Array.from(callout.attributes)) {
                details.setAttribute(attr.name, attr.value);
            }
            details.classList.remove('is-collapsible', 'is-collapsed');
            details.classList.add('online-callout');
            details.open = !callout.classList.contains('is-collapsed');
            summary.className = 'callout-title';
            title.querySelector(':scope > .callout-fold')?.remove();
            summary.append(...Array.from(title.childNodes));
            title.remove();
            details.append(summary, ...Array.from(callout.childNodes));
            callout.replaceWith(details);
        });
        wrap.querySelectorAll('.internal-embed[src]').forEach((embed) => {
            if (embed.querySelector('img')) return;
            const path = this.resolveWikilinkMedia(embed.getAttribute('src') ?? '', sourcePath);
            if (!path) return;
            const extension = path.slice(path.lastIndexOf('.') + 1);
            if (!this.onlineMediaMime(extension).startsWith('image/')) return;
            const img = wrap.ownerDocument.createElement('img');
            img.src = '/online/api/media?path=' + encodeURIComponent(path);
            img.alt = embed.getAttribute('alt') ?? path.split('/').pop() ?? '';
            const width = embed.getAttribute('width');
            if (width) img.setAttribute('width', width);
            embed.append(img);
        });
        let sel = 'img, video[src], audio[src], source[src]';
        wrap.querySelectorAll(sel).forEach((node) => {
            const src = node.getAttribute('src') ?? '';
            let vaultPath = this.resolveDisplayedMediaSrc(src, sourcePath, node);
            if (vaultPath) {
                node.setAttribute('src', '/online/api/media?path=' + encodeURIComponent(vaultPath));
            }
        });
        wrap.querySelectorAll('img[data-src], video[data-src]').forEach((node) => {
            let ds = node.getAttribute('data-src');
            if (!ds) {
                return;
            }
            let vaultPath = this.resolveDisplayedMediaSrc(ds, sourcePath, node);
            if (vaultPath) {
                const url = '/online/api/media?path=' + encodeURIComponent(vaultPath);
                node.setAttribute('data-src', url);
                const src = node.getAttribute('src');
                if (!src || /^(app|file):/i.test(src)) node.setAttribute('src', url);
            }
        });
        return wrap.innerHTML;
    }

    /** `filename=数独.html` 或 `[[folder/数独.html]]`：只认 .html / .htm，并解析到库内文件 */
    resolveOnlineHtmlFile(rawName: string): TFile | null {
        const exact = this.app.vault.getAbstractFileByPath(rawName);
        if (exact instanceof TFile && isHtmlExtension(exact.extension)) {
            return exact;
        }
        const name = htmlLookupName(rawName);
        if (!name) {
            return null;
        }
        const via = noteChainPlugin(this.app)?.easyapi?.file?.get_tfile(name, true);
        if (via instanceof TFile && isHtmlExtension(via.extension)) {
            return via;
        }
        const normalized = name.replace(/\\/g, '/');
        const byPath = this.normalizeOnlineVaultPath(normalized);
        if (byPath) {
            const abs = this.app.vault.getAbstractFileByPath(byPath);
            if (abs instanceof TFile && isHtmlExtension(abs.extension)) {
                return abs;
            }
        }
        const base = normalized.includes('/')
            ? normalized.slice(normalized.lastIndexOf('/') + 1)
            : normalized;
        const baseLower = base.toLowerCase();
        const hits = this.app.vault
            .getFiles()
            .filter((f) => f.name.toLowerCase() === baseLower && isHtmlExtension(f.extension));
        if (normalized.includes('/')) {
            const pathLower = normalized.toLowerCase();
            return (
                hits.find(
                    (f) =>
                        f.path.toLowerCase() === pathLower ||
                        f.path.toLowerCase().endsWith('/' + pathLower),
                ) ?? null
            );
        }
        return hits[0] ?? null;
    }

    /** 静态页的目录 URL，供 `<base href>` 解析同目录资源 */
    onlineVaultBaseHref(filePath: string): string {
        const slash = filePath.lastIndexOf('/');
        const dir = slash >= 0 ? filePath.slice(0, slash) : '';
        const encoded = dir
            ? dir
                  .split('/')
                  .map((seg) => encodeURIComponent(seg))
                  .join('/') + '/'
            : '';
        return '/online/vault/' + encoded;
    }

    async handleOnlineVaultStatic(res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            const rel = vaultPathFromOnlineStatic(parsedUrl.pathname);
            if (!rel) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
                return;
            }
            const abs = this.app.vault.getAbstractFileByPath(rel);
            if (!(abs instanceof TFile)) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
                return;
            }
            await this.sendVaultFile(res, abs, 'no-cache');
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(errorMessage(error) || 'read failed');
        }
    }

    private onlineMediaMime(extension: string): string {
        let ext = (extension || '').toLowerCase().replace(/^\./, '');
        let map: Record<string, string> = {
            png: 'image/png',
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            gif: 'image/gif',
            webp: 'image/webp',
            svg: 'image/svg+xml',
            ico: 'image/x-icon',
            bmp: 'image/bmp',
            avif: 'image/avif',
            mp4: 'video/mp4',
            webm: 'video/webm',
            ogv: 'video/ogg',
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            ogg: 'audio/ogg',
            flac: 'audio/flac',
            m4a: 'audio/mp4',
            aac: 'audio/aac',
            pdf: 'application/pdf',
            woff: 'font/woff',
            woff2: 'font/woff2',
            ttf: 'font/ttf',
            otf: 'font/otf',
            html: 'text/html; charset=utf-8',
            htm: 'text/html; charset=utf-8',
            css: 'text/css; charset=utf-8',
            js: 'text/javascript; charset=utf-8',
            mjs: 'text/javascript; charset=utf-8',
            json: 'application/json; charset=utf-8',
            map: 'application/json; charset=utf-8',
            txt: 'text/plain; charset=utf-8',
            xml: 'application/xml; charset=utf-8',
            wasm: 'application/wasm',
            webmanifest: 'application/manifest+json',
        };
        return map[ext] || 'application/octet-stream';
    }

    private async sendVaultFile(res: HttpRes, file: TFile, cacheControl: string) {
        let raw = await this.app.vault.readBinary(file);
        let body =
            raw instanceof ArrayBuffer
                ? Buffer.from(raw)
                : Buffer.isBuffer(raw)
                  ? raw
                  : Buffer.from(raw as Uint8Array);
        res.writeHead(200, {
            'Content-Type': this.onlineMediaMime(file.extension),
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': cacheControl,
            'X-Content-Type-Options': 'nosniff',
        });
        res.end(body);
    }

    async handleOnlineMedia(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            let pathParam = parsedUrl.query && (parsedUrl.query.path as string | undefined);
            let p = this.normalizeOnlineVaultPath(pathParam);
            if (!p) {
                res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Bad path');
                return;
            }
            let abs = this.app.vault.getAbstractFileByPath(p);
            if (!abs || !(abs instanceof TFile)) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
                return;
            }
            let raw = await this.app.vault.readBinary(abs);
            let body =
                raw instanceof ArrayBuffer
                    ? Buffer.from(raw)
                    : Buffer.isBuffer(raw)
                      ? raw
                      : Buffer.from(raw as Uint8Array);
            const download = queryString(parsedUrl, 'download') === '1';
            const name = encodeURIComponent(abs.name).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16));
            res.writeHead(200, {
                'Content-Type': download ? 'application/octet-stream' : this.onlineMediaMime(abs.extension),
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=3600',
                'X-Content-Type-Options': 'nosniff',
                ...(download ? { 'Content-Disposition': "attachment; filename*=UTF-8''" + name } : {}),
            });
            res.end(body);
        } catch (error: unknown) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(errorMessage(error) || 'read failed');
        }
    }

    /**
     * 静态 HTML 经 easyapi.fs 读库外文件（如 `D:/Music/...`）。
     * `abspath` 认系统绝对路径、库内路径和 `${ENV}`。支持 Range，供 `<audio>` 拖动。
     */
    async handleOnlineFs(req: HttpReq, res: HttpRes, parsedUrl: ParsedReqUrl) {
        try {
            const raw = queryString(parsedUrl, 'path').trim();
            if (!raw) {
                res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Bad path');
                return;
            }
            const fsApi = noteChainPlugin(this.app)?.easyapi?.fs;
            if (!fsApi) {
                res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('easyapi.fs is not available');
                return;
            }
            if (queryString(parsedUrl, 'images') === '1' || queryString(parsedUrl, 'audio') === '1') {
                const dir = fsApi.abspath(raw, true);
                if (!dir || !fsApi.isdir(dir)) {
                    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                    res.end('Not found');
                    return;
                }
                const listing = queryString(parsedUrl, 'audio') === '1'
                    ? listAudioRelative(fsApi, dir)
                    : {
                        files: fsApi
                            .list_dir(dir, true, 0, true)
                            .map((item) => fsApi.path.basename(item))
                            .filter((name) => isCoverImageName(name))
                            .sort((a, b) => a.localeCompare(b, 'zh')),
                    };
                res.writeHead(200, {
                    'Content-Type': 'application/json; charset=utf-8',
                    'Cache-Control': queryString(parsedUrl, 'audio') === '1' ? 'no-store' : 'private, max-age=60',
                });
                res.end(JSON.stringify(listing));
                return;
            }
            const abs = fsApi.abspath(raw, true);
            if (!abs || !fsApi.isfile(abs)) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('Not found');
                return;
            }
            const size = fsApi.fs.statSync(abs).size;
            const mime = this.onlineMediaMime(fsApi.path.extname(abs));
            const rangeHeader = headerOne(req.headers, 'range');
            const range = rangeHeader ? parseByteRange(rangeHeader, size) : null;
            if (rangeHeader && !range) {
                res.writeHead(416, {
                    'Content-Range': 'bytes */' + String(size),
                    'Accept-Ranges': 'bytes',
                });
                res.end();
                return;
            }
            const start = range ? range.start : 0;
            const end = range ? range.end : size - 1;
            const headers: Record<string, string | number> = {
                'Content-Type': mime,
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'private, max-age=3600',
                'X-Content-Type-Options': 'nosniff',
                'Content-Length': size === 0 ? 0 : end - start + 1,
            };
            if (range) {
                headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
            }
            res.writeHead(range ? 206 : 200, headers);
            if (size === 0) {
                res.end();
                return;
            }
            const stream = fsApi.fs.createReadStream(abs, { start, end });
            stream.on('error', (err: Error) => {
                if (!res.headersSent) {
                    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
                    res.end(errorMessage(err) || 'read failed');
                    return;
                }
                res.socket?.destroy?.();
            });
            res.on('close', () => {
                if (!res.writableEnded) {
                    stream.destroy?.();
                }
            });
            stream.pipe(res);
        } catch (error: unknown) {
            if (res.headersSent) {
                return;
            }
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(errorMessage(error) || 'read failed');
        }
    }
}

export function queryString(parsed: ParsedReqUrl, key: string): string {
    const value = parsed.query ? parsed.query[key] : undefined;
    if (typeof value === 'string') {
        return value;
    }
    if (Array.isArray(value) && typeof value[0] === 'string') {
        return value[0];
    }
    return '';
}

/** 页面里没有 `<base>` 时插入，让相对路径落到该 HTML 所在目录。 */
export function injectHtmlBase(html: string, baseHref: string): string {
    if (/<base\b/i.test(html)) {
        return html;
    }
    const tag = '<base href="' + baseHref.replace(/"/g, '%22') + '">';
    if (/<head\b[^>]*>/i.test(html)) {
        return html.replace(/<head\b[^>]*>/i, (open) => open + tag);
    }
    if (/<html\b[^>]*>/i.test(html)) {
        return html.replace(/<html\b[^>]*>/i, (open) => open + '<head>' + tag + '</head>');
    }
    return '<head>' + tag + '</head>' + html;
}

export function isHtmlExtension(ext: string): boolean {
    const e = ext.toLowerCase();
    return e === 'html' || e === 'htm';
}

function htmlLookupName(raw: string): string | null {
    let name = raw.trim();
    if (!name) {
        return null;
    }
    name = name.replace(/^!?\[\[/, '').replace(/\]\]\s*$/, '').trim();
    const pipe = name.indexOf('|');
    if (pipe >= 0) {
        name = name.slice(0, pipe).trim();
    }
    const withFragment = /^(.*\.html?)(#[^#]*)?$/i.exec(name);
    if (!withFragment) {
        return null;
    }
    const fileName = withFragment[1].trim();
    return fileName || null;
}

function headerOne(
    headers: HttpReq['headers'],
    name: string,
): string {
    const value = headers[name] ?? headers[name.toLowerCase()];
    if (typeof value === 'string') {
        return value;
    }
    if (Array.isArray(value) && typeof value[0] === 'string') {
        return value[0];
    }
    return '';
}

const COVER_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif']);
const AUDIO_EXT = new Set(['flac', 'mp3', 'wav', 'ape', 'aac', 'm4a', 'ogg', 'opus']);
const AUDIO_LIST_MAX = 20000;
const AUDIO_LIST_DEPTH = 8;

type FsListApi = {
    isdir: (path: string) => boolean;
    isfile: (path: string) => boolean;
    list_dir: (path: string, onlyFiles?: boolean, recursive?: number, excludeHidden?: boolean) => string[];
    path: { basename: (p: string, ext?: string) => string; extname: (p: string) => string };
};

/** 相对 `root` 的音频路径，正斜杠。深度和数量有上限，避免扫到整块盘。 */
function listAudioRelative(fsApi: FsListApi, root: string): { files: string[]; truncated: boolean } {
    const files: string[] = [];
    const seen = new Set<string>();
    let truncated = false;
    const rootKey = root.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();
    const walk = (dir: string, depth: number) => {
        if (truncated) {
            return;
        }
        const dirKey = dir.replace(/[\\/]+$/, '').replace(/\\/g, '/').toLowerCase();
        if (seen.has(dirKey)) {
            return;
        }
        seen.add(dirKey);
        if (depth > AUDIO_LIST_DEPTH) {
            truncated = true;
            return;
        }
        const items = fsApi.list_dir(dir, false, 0, true);
        const subdirs: string[] = [];
        for (const item of items) {
            if (fsApi.isdir(item)) {
                subdirs.push(item);
                continue;
            }
            if (!fsApi.isfile(item) || files.length >= AUDIO_LIST_MAX) {
                if (files.length >= AUDIO_LIST_MAX) {
                    truncated = true;
                }
                continue;
            }
            const base = fsApi.path.basename(item);
            if (base.toLowerCase().includes('.downloading')) {
                continue;
            }
            const ext = fsApi.path.extname(item).replace(/^\./, '').toLowerCase();
            if (!AUDIO_EXT.has(ext)) {
                continue;
            }
            const rel = audioRelPath(rootKey, item);
            if (rel) {
                files.push(rel);
            }
        }
        for (const sub of subdirs) {
            walk(sub, depth + 1);
            if (truncated) {
                return;
            }
        }
    };
    walk(root, 0);
    files.sort((a, b) => a.localeCompare(b, 'zh'));
    return { files, truncated };
}

function audioRelPath(rootKey: string, file: string): string | null {
    const norm = file.replace(/\\/g, '/');
    const prefix = rootKey + '/';
    if (!norm.toLowerCase().startsWith(prefix)) {
        return null;
    }
    const rel = norm.slice(prefix.length);
    if (!rel || rel.split('/').includes('..')) {
        return null;
    }
    return rel;
}

function isCoverImageName(name: string): boolean {
    const dot = name.lastIndexOf('.');
    if (dot <= 0) {
        return false;
    }
    return COVER_IMAGE_EXT.has(name.slice(dot + 1).toLowerCase());
}

/** `bytes=start-end` 的第一段。不合法时返回 null。 */
function parseByteRange(header: string, size: number): { start: number; end: number } | null {
    if (size <= 0) {
        return null;
    }
    const first = header.split(',')[0]?.trim() ?? '';
    const match = /^bytes=(\d*)-(\d*)$/i.exec(first);
    if (!match) {
        return null;
    }
    const startStr = match[1] ?? '';
    const endStr = match[2] ?? '';
    if (!startStr && !endStr) {
        return null;
    }
    if (!startStr) {
        const suffix = Number(endStr);
        if (!Number.isInteger(suffix) || suffix <= 0) {
            return null;
        }
        const len = Math.min(suffix, size);
        return { start: size - len, end: size - 1 };
    }
    const start = Number(startStr);
    let end = endStr === '' ? size - 1 : Number(endStr);
    if (!Number.isInteger(start) || !Number.isInteger(end)) {
        return null;
    }
    if (start < 0 || start >= size || end < start) {
        return null;
    }
    if (end >= size) {
        end = size - 1;
    }
    return { start, end };
}

function vaultPathFromOnlineStatic(pathname: string | null): string | null {
    const prefix = '/online/vault/';
    if (!pathname || !pathname.startsWith(prefix)) {
        return null;
    }
    const rest = pathname.slice(prefix.length);
    if (!rest || rest.endsWith('/')) {
        return null;
    }
    const parts: string[] = [];
    for (const seg of rest.split('/')) {
        if (!seg || seg === '.' || seg === '..') {
            return null;
        }
        let decoded: string;
        try {
            decoded = decodeURIComponent(seg);
        } catch {
            return null;
        }
        if (
            !decoded ||
            decoded === '.' ||
            decoded === '..' ||
            decoded.includes('/') ||
            decoded.includes('\\') ||
            decoded.includes('\0')
        ) {
            return null;
        }
        parts.push(decoded);
    }
    return parts.join('/');
}
