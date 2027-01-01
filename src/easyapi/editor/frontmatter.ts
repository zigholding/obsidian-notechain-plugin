import { TAbstractFile, TFile, TFolder, App } from 'obsidian';
import type { EasyAPI } from '../easyapi';
import type { EasyEditor } from '../editor';
import { vaultBasePath } from '../../obsidian-app';


// Compare YAML values structurally; metadataCache parses them into new objects.
function yamlEqual(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return false;
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length &&
        keys.every(k => Object.prototype.hasOwnProperty.call(right, k) && yamlEqual(left[k], right[k]));
}

function topLevelKey(path: string): string {
    return path.trim().split('.')[0].replace(/\[-?\d+\]$/, '');
}

function pathValue(data: unknown, path: string): unknown {
    for (const part of path.trim().split('.')) {
        const match = part.match(/^(.*?)(\[-?\d+\])?$/);
        if (!match || !data || typeof data !== 'object') return undefined;
        data = (data as Record<string, unknown>)[match[1]];
        if (match[2]) {
            if (!Array.isArray(data)) return undefined;
            const index = Number(match[2].slice(1, -1));
            data = data[index < 0 ? data.length + index : index];
        }
    }
    return data;
}

function snapshotEqual(actual: Record<string, unknown> | undefined, expected: Record<string, unknown>): boolean {
    return Object.keys(expected).every(k => yamlEqual(actual?.[k], expected[k]));
}

export class EasyEditorFrontmatter {
	app!: App;
	ea!: EasyAPI;
	nretry!: number;

    async set_frontmatter(this: EasyEditor, 
        tfile: TFile | string | Array<TFile | string>,
        key: string,
        value: unknown,
        nretry = this.nretry
    ): Promise<boolean> {
        const kv: Record<string, unknown> = {};
        kv[key] = value;
        return this.set_multi_frontmatter(tfile, kv, nretry);
    }

    check_frontmatter(this: EasyEditor, tfile: TFile, kv: Record<string, unknown>): boolean {
        try {
            if (!tfile) { return false; }
            const meta = this.app.metadataCache.getFileCache(tfile);
            if (!meta) return false;
            for (const k in kv) {
                const value = kv[k];
                // Negative indices insert, and array deletion shifts subsequent
                // elements. A matching scalar is not proof those operations ran.
                if (value === '$DELETE' || /\[-\d+\]/.test(k)) return false;
                const actual = pathValue(meta.frontmatter, k);
                if (value == null && actual == null && !/\[/.test(k)) continue;
                if (!yamlEqual(actual, value)) return false;
            }
            return true;
        } catch {
            return false;
        }
    }

    async wait_frontmatter(this: EasyEditor, tfile: TFile, kv: Record<string, unknown>, timeout = 3000): Promise<boolean> {
        return this.wait_frontmatter_condition(tfile, () => this.check_frontmatter(tfile, kv), timeout);
    }

    async wait_frontmatter_condition(this: EasyEditor, tfile: TFile, check: () => boolean, timeout: number): Promise<boolean> {
        if (check()) return true;
        return new Promise((resolve) => {
            const finish = (matched: boolean) => {
                window.clearTimeout(timer);
                this.app.metadataCache.offref(off);
                resolve(matched);
            };
            const timer = window.setTimeout(() => finish(check()), timeout);
            const off = this.app.metadataCache.on('changed', (file: TFile) => {
                if (file.path === tfile.path && check()) finish(true);
            });
            // Cache may have updated between the initial check and subscription.
            if (check()) finish(true);
        });
    }

    async set_multi_frontmatter(this: EasyEditor, 
        tfile: TFile | string | Array<TFile | string>,
        kv: Record<string, unknown>,
        nretry = this.nretry
    ): Promise<boolean> {
        if (Array.isArray(tfile)) {
            for (const item of tfile) {
                const ok = await this.set_multi_frontmatter(item, kv, nretry);
                if (!ok) return false;
            }
            return true;
        }

        if (typeof tfile === 'string') {
            const resolved = this.ea.file.get_tfile(tfile);
            if (!(resolved instanceof TFile)) {
                return false;
            }
            tfile = resolved;
        }

        if (!(tfile instanceof TFile)) {
            return false;
        }

        if (this.check_frontmatter(tfile, kv)) return true;
        if (nretry <= 0) return false;

        const expected: Record<string, unknown> = Object.create(null);
        await this.app.fileManager.processFrontMatter(tfile, (fm: Record<string, unknown>) => {
            for (const k in kv) this.set_obj_value(fm, k, kv[k]);
            // Capture the actual result of the write, including array append,
            // insertion and deletion semantics. Do not apply mutations again.
            for (const k in kv) {
                const key = topLevelKey(k);
                expected[key] = Object.prototype.hasOwnProperty.call(fm, key) ? fm[key] : undefined;
            }
        });

        const check = () => {
            const meta = this.app.metadataCache.getFileCache(tfile);
            return !!meta && snapshotEqual(meta.frontmatter, expected);
        };
        // Most writes publish a cache event promptly. Bound confirmation time
        // even when the historical default permits ten write retries.
        return this.wait_frontmatter_condition(tfile, check, Math.min(nretry * 1000, 3000));
    }

    get_frontmatter(this: EasyEditor, tfile: TAbstractFile|string, key: string, default_value: unknown = null): unknown {
        try {
            if (!tfile) { return default_value; }
            if (typeof tfile === 'string') {
                const resolved = this.ea.file.get_tfile(tfile);
                if (!(resolved instanceof TFile)) { return default_value; }
                tfile = resolved;
            }
            if (tfile instanceof TFile) {
                const meta = this.app.metadataCache.getFileCache(tfile);
                if (meta?.frontmatter) {
                    if (Object.prototype.hasOwnProperty.call(meta.frontmatter, key)) {
                        return meta.frontmatter[key] ?? default_value;
                    }
                    const keys = key.split('.');
                    let cfm: unknown = meta.frontmatter;
                    for (const k of keys) {
                        const items = k.match(/^(.*?)(\[-?\d+\])?$/);
                        if (!items) { return default_value; }
                        if (items[1]) {
                            if (!cfm || typeof cfm !== 'object') { return default_value; }
                            cfm = (cfm as Record<string, unknown>)[items[1]];
                        }
                        if (cfm == null) { return default_value; }
                        if (Array.isArray(cfm) && items[2]) {
                            let i = parseInt(items[2].slice(1, items[2].length - 1));
                            if (i < 0) {
                                i = i + cfm.length;
                            }
                            cfm = cfm[i];
                        }
                    }
                    return cfm;
                }
                // If the file has no frontmatter (or cache hasn't loaded yet),
                // keep behavior consistent and return the provided default.
                return default_value;
            }else if (tfile instanceof TFolder) {
                let sfile = this.ea.file.get_tfile(tfile.path+'/'+tfile.name+'.md');
                if (sfile) {
                    return this.get_frontmatter(sfile,key,default_value)
                }
                return default_value;
            }
            return default_value;
        } catch {
            return default_value;
        }
    }

    get_vault_name(this: EasyEditor): string {
        let items = vaultBasePath(this.app).split('\\');
        items = items[items.length - 1].split('/');
        return items[items.length - 1];
    }

    get_frontmatter_config(
        this: EasyEditor, tfile: TAbstractFile, key: string,
        onReference?: (source: TFile, value: unknown) => void,
    ): unknown {
        let value = this.get_inherited_frontmatter(tfile, key);
        let visited: Set<TFile> | undefined;
        while (typeof value === 'string' && value.trim()) {
            const source = this.ea.file.get_tfile(value);
            if (!source || source.extension !== 'md') break;
            if (source === tfile || visited?.has(source)) return null;
            (visited ??= new Set<TFile>()).add(source);

            // Only an explicit value on the referenced note overrides the literal.
            // Track missing fields too, so adding the key later updates consumers.
            const referenced = this.get_frontmatter(source, key);
            onReference?.(source, referenced);
            if (referenced == null) break;
            value = referenced;
        }
        return value;
    }

    get_inherited_frontmatter(this: EasyEditor, tfile: TAbstractFile, key: string): unknown {
        if (tfile instanceof TFile) {
            if (tfile.extension == 'md') {
                const config = this.get_frontmatter(tfile, key);
                if (config != null) { return config; }
            } else {
                const file = this.ea.file.get_tfile(
                    tfile.path.slice(0, tfile.path.length - tfile.extension.length) + 'md'
                );
                if (file) {
                    const config = this.get_frontmatter(file, key);
                    if (config != null) { return config; }
                }
            }
        } else {
            const file = this.ea.file.get_tfile(tfile.path + '/' + tfile.name + '.md');
            if (file) {
                let config = this.get_frontmatter(file, key + '_folder');
                if (config != null) { return config; }
                config = this.get_frontmatter(file, key);
                if (config != null) { return config; }
            }
        }

        let dir: TAbstractFile | null = tfile.parent;
        while (dir) {
            let cfile: TFile | null;
            if (dir.parent) {
                cfile = this.ea.file.get_tfile(dir.path + '/' + dir.name + '.md');
            } else {
                cfile = this.ea.file.get_tfile(this.get_vault_name());
            }
            const config = cfile ? this.get_frontmatter(cfile, key) : null;
            if (config != null) { return config; }
            dir = dir.parent;
        }
        return null;
    }

    async set_frontmatter_align_file(this: EasyEditor, src: TFile, dst: TFile, field: string) {
        if (field) {
            const value = this.get_frontmatter(src, field);
            if (value) {
                await this.set_frontmatter(dst, field, value, 1);
            }
        }
    }

}
