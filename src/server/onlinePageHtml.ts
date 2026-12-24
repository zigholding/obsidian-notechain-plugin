export const ONLINE_PAGE_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>在线笔记</title>
    <style>
        :root {
            color-scheme: light dark;
            --surface: light-dark(#fffefa, #202521);
            --background: light-dark(#f2f4ef, #171b18);
            --ink: light-dark(#222d26, #e6eee7);
            --muted: light-dark(#536359, #abbab0);
            --line: light-dark(#d4ddd4, #3b4940);
            --selected: light-dark(#e2eee4, #314538);
            --accent: light-dark(#256043, #a8dfb8);
        }
        * { box-sizing: border-box; }
        body { margin: 0; background: var(--background); color: var(--ink); font: 16px/1.5 system-ui, sans-serif; }
        .topbar { position: sticky; top: 0; z-index: 2; background: var(--surface); border-bottom: 1px solid var(--line); }
        .topbar-inner, .layout { width: min(100% - 2rem, 82rem); margin-inline: auto; }
        .topbar-inner { min-height: 4rem; display: flex; align-items: center; gap: 0.6rem; }
        .current { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); font-size: 0.85rem; }
        .layout { display: grid; grid-template-columns: minmax(15rem, 19rem) minmax(0, 1fr); gap: clamp(1rem, 3vw, 2.5rem); align-items: start; padding-block: 1.5rem 3rem; }
        .layout.collapsed { grid-template-columns: minmax(0, 1fr); }
        .finder { position: sticky; top: 5.5rem; }
        .collapsed .finder { display: none; }
        .row, .toolbar { display: flex; gap: 0.5rem; align-items: center; }
        .toolbar { margin-bottom: 1rem; }
        .toolbar:not(:has(:not(.hidden))) { display: none; }
        input[type="search"], button { font: inherit; border-radius: 0.55rem; border: 1px solid var(--line); }
        input[type="search"] { flex: 1; min-width: 0; width: 100%; padding: 0.55rem 0.7rem; background: var(--surface); color: inherit; }
        button { padding: 0.45rem 0.75rem; cursor: pointer; color: inherit; background: var(--surface); }
        button:hover, #results a:hover, #results a[aria-current="page"], #btnToggleFinder[aria-expanded="true"] { background: var(--selected); }
        button.primary { background: #256043; color: white; border-color: transparent; }
        button:disabled { opacity: 0.55; cursor: not-allowed; }
        :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        #resultStatus { color: var(--muted); font-size: 0.8rem; margin: 0.9rem 0 0.4rem; }
        #results { list-style: none; padding: 0.15rem; margin: 0; max-height: calc(100dvh - 11rem); overflow: auto; }
        #results a { display: block; padding: 0.6rem 0.7rem; border-radius: 0.55rem; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
        .path { display: block; font-size: 0.75rem; color: var(--muted); }
        .panel { width: 100%; max-width: 58rem; justify-self: center; min-width: 0; min-height: 14rem; border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); padding: clamp(1rem, 4vw, 3rem); }
        #noteTitle { margin: 0 0 1rem; font-size: clamp(1.55rem, 3vw, 2.5rem); line-height: 1.2; overflow-wrap: anywhere; }
        #emptyNote { color: var(--muted); }
        @media (max-width: 700px) {
            .layout { grid-template-columns: minmax(0, 1fr); padding-top: 1rem; }
            .finder { position: static; }
            #results { max-height: 38dvh; }
        }
        /* 在线预览：结构由 MarkdownRenderer 生成，样式接近 Obsidian 阅读视图 */
        #viewer.obsidian-online-render {
            overflow-wrap: anywhere; margin: 0;
            font-size: 16px; line-height: 1.75; text-align: left;
            --on-text: #1e1e1e; --on-muted: #5c5c5c; --on-border: #d4d4d4; --on-code-bg: #f3f3f3; --on-link: #0969da;
        }
        @media (prefers-color-scheme: dark) {
            #viewer.obsidian-online-render {
                --on-text: #dcddde; --on-muted: #a0a4a8; --on-border: #3d3d3d; --on-code-bg: #2a2a2a; --on-link: #79c0ff;
            }
        }
        #viewer.obsidian-online-render { color: var(--on-text); }
        #viewer.obsidian-online-render .online-loading { color: var(--on-muted); margin: 0.25rem 0; }
        #viewer.obsidian-online-render .markdown-rendered > :first-child { margin-top: 0; }
        #viewer.obsidian-online-render .markdown-rendered > :last-child { margin-bottom: 0; }
        #viewer.obsidian-online-render p { margin: 0.65em 0; }
        #viewer.obsidian-online-render h1 { font-size: 1.75em; font-weight: 600; margin: 0.75em 0 0.4em; line-height: 1.25; border-bottom: 1px solid var(--on-border); padding-bottom: 0.2em; }
        #viewer.obsidian-online-render h2 { font-size: 1.45em; font-weight: 600; margin: 0.7em 0 0.35em; line-height: 1.3; }
        #viewer.obsidian-online-render h3 { font-size: 1.2em; font-weight: 600; margin: 0.65em 0 0.3em; }
        #viewer.obsidian-online-render h4, #viewer.obsidian-online-render h5, #viewer.obsidian-online-render h6 { font-weight: 600; margin: 0.55em 0 0.25em; }
        #viewer.obsidian-online-render ul, #viewer.obsidian-online-render ol { margin: 0.55em 0; padding-left: 1.45em; }
        #viewer.obsidian-online-render li { margin: 0.2em 0; }
        #viewer.obsidian-online-render blockquote { margin: 0.6em 0; padding: 0 0 0 0.9em; border-left: 3px solid var(--on-border); color: var(--on-muted); }
        #viewer.obsidian-online-render hr { border: none; border-top: 1px solid var(--on-border); margin: 1em 0; }
        #viewer.obsidian-online-render code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; padding: 0.12em 0.35em; border-radius: 4px; background: var(--on-code-bg); }
        #viewer.obsidian-online-render pre { margin: 0.65em 0; padding: 0.75rem 1rem; border-radius: 6px; background: var(--on-code-bg); overflow: auto; }
        #viewer.obsidian-online-render pre code { padding: 0; background: none; font-size: 0.85em; }
        #viewer.obsidian-online-render .online-copy-source { position: relative; padding-inline-end: 2.4rem; }
        #viewer .online-copy { position: absolute; inset-block-start: 0.28rem; inset-inline-end: 0.28rem; width: 1.8rem; height: 1.8rem; padding: 0; border-radius: 0.35rem; color: var(--muted); line-height: 1; }
        #viewer .online-copy::before, #viewer .online-copy::after { content: ""; position: absolute; width: 0.53rem; height: 0.63rem; border: 1px solid currentColor; border-radius: 0.13rem; }
        #viewer .online-copy::before { top: 0.39rem; left: 0.72rem; }
        #viewer .online-copy::after { top: 0.59rem; left: 0.52rem; background: var(--surface); }
        #viewer .online-copy[data-copied]::before { content: "✓"; inset: 0; width: auto; height: auto; border: none; display: grid; place-items: center; }
        #viewer .online-copy[data-copied]::after { content: none; }
        .clipboard-buffer { position: fixed; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
        #viewer.obsidian-online-render a.internal-link { color: var(--on-link); text-decoration: none; font-weight: 500; }
        #viewer.obsidian-online-render a.internal-link:hover { text-decoration: underline; }
        #viewer.obsidian-online-render a.external-link { color: var(--on-link); }
        #viewer.obsidian-online-render img { max-width: 100%; height: auto; border-radius: 4px; }
        #viewer.obsidian-online-render table { display: block; overflow-x: auto; border-collapse: collapse; width: 100%; margin: 0.65em 0; font-size: 0.95em; }
        #viewer.obsidian-online-render th, #viewer.obsidian-online-render td { border: 1px solid var(--on-border); padding: 0.35em 0.55em; }
        #viewer.obsidian-online-render th { background: var(--on-code-bg); font-weight: 600; }
        #viewer.obsidian-online-render .callout { margin: 0.65em 0; padding: 0.5em 0.75em; border-radius: 6px; border: 1px solid var(--on-border); background: var(--on-code-bg); }
        #viewer.obsidian-online-render .callout-title { font-weight: 600; margin-bottom: 0.35em; }
        #viewer.obsidian-online-render .callout-icon { display: inline-flex; vertical-align: middle; margin-inline-end: 0.4em; }
        #viewer.obsidian-online-render .callout-icon svg { width: 1em; height: 1em; }
        #viewer.obsidian-online-render .callout-title-inner { display: inline; }
        #viewer.obsidian-online-render .online-callout > summary { display: list-item; cursor: pointer; margin-bottom: 0; }
        #viewer.obsidian-online-render .online-callout[open] > .callout-content { display: block !important; }
        #viewer.obsidian-online-render .task-list-item-checkbox { margin-right: 0.4em; }
        #viewer.obsidian-online-render .textarea-container textarea.code_block_textarea { pointer-events: auto; }
        #viewer.obsidian-online-render .code_block_textarea_btn_container { pointer-events: auto; }
        #viewer.obsidian-online-render button.code_block_textarea_btn { cursor: pointer; }
        #editor { width: 100%; min-height: 320px; box-sizing: border-box; padding: 0.6rem; font-family: ui-monospace, monospace; font-size: 0.88rem; border-radius: 6px; border: 1px solid #8884; resize: vertical; }
        .msg { font-size: 0.9rem; margin-top: 0.5rem; white-space: pre-wrap; word-break: break-word; max-height: 45vh; overflow: auto; }
        .msg:empty { display: none; }
        .msg.err { color: #c22; }
        .msg.ok { color: #2a7; }
        .hidden { display: none !important; }
    </style>
</head>
<body>
    <header class="topbar">
        <div class="topbar-inner">
            <button type="button" id="btnToggleFinder" aria-expanded="true" aria-controls="finder">笔记</button>
            <button type="button" id="btnHome" class="hidden">入口笔记</button>
            <span class="current" id="currentLabel"></span>
            <button type="button" id="btnEdit" class="hidden">编辑</button>
        </div>
    </header>
    <div id="layout" class="layout">
        <aside id="finder" class="finder" aria-label="浏览笔记">
            <form id="searchForm" class="row" role="search">
                <input type="search" id="q" aria-label="搜索笔记" placeholder="搜索标题或路径" autocomplete="off">
                <button type="submit">搜索</button>
            </form>
            <p id="resultStatus" role="status"></p>
            <ul id="results" aria-label="笔记列表"></ul>
        </aside>
        <main class="panel">
            <p id="emptyNote">从列表选择一篇笔记，或搜索标题和路径。</p>
            <h1 id="noteTitle" class="hidden" tabindex="-1"></h1>
            <div class="toolbar">
                <button type="button" class="hidden" id="btnView">查看</button>
                <button type="button" class="primary hidden" id="btnSave">保存</button>
            </div>
            <p class="msg" id="msg" role="status"></p>
            <div id="viewer" class="markdown-preview-view obsidian-online-render hidden" role="document"></div>
            <label for="editor" class="hidden">Markdown 正文</label>
            <textarea id="editor" class="hidden" spellcheck="false"></textarea>
        </main>
    </div>
    <script>
(function () {
    var layout = document.getElementById('layout');
    var btnToggleFinder = document.getElementById('btnToggleFinder');
    var q = document.getElementById('q');
    var searchForm = document.getElementById('searchForm');
    var resultStatus = document.getElementById('resultStatus');
    var noteTitle = document.getElementById('noteTitle');
    var emptyNote = document.getElementById('emptyNote');
    var searchTimer;
    var searchRequest;
    var narrowScreen = window.matchMedia('(max-width: 700px)');
    var btnHome = document.getElementById('btnHome');
    var results = document.getElementById('results');
    var currentLabel = document.getElementById('currentLabel');
    var btnView = document.getElementById('btnView');
    var btnEdit = document.getElementById('btnEdit');
    var btnSave = document.getElementById('btnSave');
    var viewer = document.getElementById('viewer');
    var editor = document.getElementById('editor');
    var msg = document.getElementById('msg');
    var currentPath = '';
    var mode = 'none';
    /** 每次打开/重渲染递增，防止慢速 render 流在切换笔记后仍写回 viewer */
    var loadGeneration = 0;
    /** URL ?filename= / ?path= 解析后的库内路径，供 🏠 返回 */
    var homeEntryPath = '';
    /** 与 resolve-note 请求一致的名字（解码后），首次解析失败时点击 🏠 可重试 */
    var homeEntryQuery = '';

    function setFinderCollapsed(collapsed) {
        layout.classList.toggle('collapsed', collapsed);
        btnToggleFinder.setAttribute('aria-expanded', String(!collapsed));
    }

    btnToggleFinder.onclick = function () {
        var opening = layout.classList.contains('collapsed');
        setFinderCollapsed(!opening);
        if (opening) q.focus();
    };

    function setMsg(text, kind) {
        msg.textContent = text || '';
        msg.className = 'msg' + (kind ? ' ' + kind : '');
    }

    function setMode(m) {
        mode = m;
        emptyNote.classList.toggle('hidden', m !== 'none');
        noteTitle.classList.toggle('hidden', m === 'none');
        if (m === 'none') {
            viewer.innerHTML = '';
            viewer.classList.add('hidden');
            editor.classList.add('hidden');
            btnSave.classList.add('hidden');
            btnView.classList.add('hidden');
            btnEdit.classList.add('hidden');
            return;
        }
        viewer.classList.toggle('hidden', m !== 'view');
        editor.classList.toggle('hidden', m !== 'edit');
        btnSave.classList.toggle('hidden', m !== 'edit');
        // 查看态不显示「查看」；编辑态不显示「编辑」（编辑态显示「查看」可回到预览）
        btnView.classList.toggle('hidden', m !== 'edit' || !currentPath);
        btnEdit.classList.toggle('hidden', m !== 'view' || !currentPath || btnEdit.disabled);
    }

    function markCurrentResult() {
        results.querySelectorAll('a').forEach(function (link) {
            if (link.dataset.path === currentPath) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    function noteUrl(path) {
        var url = new URL(window.location.href);
        url.searchParams.set('note', path);
        return url;
    }

    async function search() {
        clearTimeout(searchTimer);
        if (searchRequest) searchRequest.abort();
        var request = new AbortController();
        searchRequest = request;
        var term = q.value.trim();
        results.replaceChildren();
        resultStatus.textContent = '正在加载笔记…';
        try {
            var query = term ? '?q=' + encodeURIComponent(term) : '?recent=1';
            var res = await fetch('/online/api/search' + query, { signal: request.signal });
            var data = await res.json();
            if (request.signal.aborted) return;
            if (!res.ok) throw new Error(data.error || res.statusText);
            var list = data.results || [];
            resultStatus.textContent = !list.length ? '没有匹配的笔记' :
                term ? '搜索结果 · ' + list.length + (list.length === 100 ? '（最多显示 100 篇）' : '') : '最近更新';
            list.forEach(function (item) {
                var li = document.createElement('li');
                var link = document.createElement('a');
                var title = document.createElement('strong');
                var folder = document.createElement('span');
                link.dataset.path = item.path;
                link.href = item.html ? '/online?filename=' + encodeURIComponent(item.path) : noteUrl(item.path).href;
                title.textContent = item.html ? item.path.split('/').pop() : item.basename;
                folder.className = 'path';
                folder.textContent = item.path.slice(0, item.path.lastIndexOf('/') + 1) || '根目录';
                link.append(title, folder);
                link.addEventListener('click', function (event) {
                    if (item.html || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    if (narrowScreen.matches) setFinderCollapsed(true);
                    loadNote(item.path, true);
                    noteTitle.focus({ preventScroll: true });
                });
                li.append(link);
                results.append(li);
            });
            markCurrentResult();
        } catch (e) {
            if (!request.signal.aborted) resultStatus.textContent = '加载笔记列表失败：' + e.message;
        }
    }

    /** 预览区内正在输入时，避免整段 innerHTML 替换抢走焦点（手机键盘收起） */
    function isEditableFocusInsideViewer() {
        var ae = document.activeElement;
        if (!ae || !viewer.contains(ae)) return false;
        if (ae.isContentEditable) return true;
        var t = ae.tagName;
        if (t === 'TEXTAREA') return true;
        if (t === 'INPUT') {
            var typ = (ae.getAttribute('type') || '').toLowerCase();
            if (['checkbox', 'radio', 'button', 'submit', 'file', 'hidden', 'range', 'color'].indexOf(typ) >= 0) {
                return false;
            }
            return true;
        }
        return false;
    }

    function captureViewerTextareaState() {
        var ae = document.activeElement;
        var list = viewer.querySelectorAll('textarea');
        var vals = Array.prototype.map.call(list, function (t) { return t.value; });
        var focusIdx = -1;
        if (ae && ae.tagName === 'TEXTAREA' && viewer.contains(ae)) {
            for (var i = 0; i < list.length; i++) {
                if (list[i] === ae) {
                    focusIdx = i;
                    break;
                }
            }
        }
        return { vals: vals, focusIdx: focusIdx };
    }

    async function copyPreviewText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
                await navigator.clipboard.writeText(text);
                return;
            } catch (_) {
                // 部分浏览器会拒绝 Clipboard API，继续尝试选区复制。
            }
        }
        var active = document.activeElement;
        var buffer = document.createElement('textarea');
        buffer.className = 'clipboard-buffer';
        buffer.readOnly = true;
        buffer.value = text;
        document.body.append(buffer);
        try {
            buffer.select();
            if (!document.execCommand('copy')) throw new Error('浏览器拒绝复制');
        } finally {
            buffer.remove();
            if (active && active.focus) active.focus({ preventScroll: true });
        }
    }

    function installPreviewCopyButtons() {
        viewer.querySelectorAll('pre, blockquote').forEach(function (block) {
            var code = block.querySelector(':scope > code');
            if (block.tagName === 'PRE' && !code) return;
            block.querySelectorAll('button.copy-code-button, button.copy-blockquote-button, button.copy-quote-button').forEach(function (button) {
                if (button.closest('pre, blockquote') === block) button.remove();
            });
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'online-copy';
            var label = code ? '复制代码' : '复制引用';
            button.title = label;
            button.setAttribute('aria-label', label);
            button.addEventListener('click', async function () {
                try {
                    await copyPreviewText(code ? code.textContent : block.innerText.trim());
                    button.setAttribute('data-copied', '');
                    setMsg('已复制', 'ok');
                    setTimeout(function () { button.removeAttribute('data-copied'); }, 1500);
                } catch (_) {
                    setMsg('复制失败，请选中文本后手动复制', 'err');
                }
            });
            block.classList.add('online-copy-source');
            block.prepend(button);
        });
    }

    function applyViewerMarkdownHtml(html, frameIsDone) {
        if (!frameIsDone && isEditableFocusInsideViewer()) {
            return;
        }
        var st = isEditableFocusInsideViewer() ? captureViewerTextareaState() : null;
        var previousCallouts = Array.from(viewer.querySelectorAll('details.online-callout'));
        viewer.innerHTML = '<div class="markdown-rendered">' + html + '</div>';
        installPreviewCopyButtons();
        viewer.querySelectorAll('details.online-callout').forEach(function (callout, index) {
            var previous = previousCallouts[index];
            if (previous && previous.firstElementChild?.textContent === callout.firstElementChild?.textContent) {
                callout.open = previous.open;
            }
        });
        if (!st) return;
        var tas = viewer.querySelectorAll('textarea');
        var k = Math.min(tas.length, st.vals.length);
        for (var j = 0; j < k; j++) {
            tas[j].value = st.vals[j];
        }
        if (st.focusIdx >= 0 && st.focusIdx < tas.length) {
            var ta = tas[st.focusIdx];
            requestAnimationFrame(function () {
                ta.focus();
                try {
                    var len = ta.value.length;
                    ta.setSelectionRange(len, len);
                } catch (e2) {}
            });
        }
    }

    /** 锁屏、切后台等导致 fetch/流中断时的常见错误 */
    function isTransientNetworkError(e) {
        if (!e) return false;
        var nm = e.name || '';
        if (nm === 'TypeError' || nm === 'NetworkError' || nm === 'AbortError') return true;
        var m = String(e.message || e);
        return /network|fetch|fail|aborted|closed|reset|timeout|offline|interrupted|lost|断开|load failed/i.test(m);
    }

    async function renderPreviewOnce(path, markdown, gen) {
        var res = await fetch('/online/api/render', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/x-ndjson' },
            body: JSON.stringify({ path: path, markdown: markdown })
        });
        if (gen !== loadGeneration) {
            try {
                if (res.body && res.body.cancel) res.body.cancel();
            } catch (_) {}
            return;
        }
        if (!res.ok) {
            var errText = await res.text();
            var errJson = {};
            try { errJson = JSON.parse(errText); } catch (_) {}
            throw new Error(errJson.error || res.statusText);
        }
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('ndjson') < 0 || !res.body || !res.body.getReader) {
            var data = await res.json().catch(function () { return {}; });
            if (gen !== loadGeneration) return;
            applyViewerMarkdownHtml(data.html || '', true);
            return;
        }
        var reader = res.body.getReader();
        var dec = new TextDecoder();
        var buf = '';
        while (true) {
            var rd = await reader.read();
            if (gen !== loadGeneration) {
                try { reader.cancel(); } catch (_) {}
                return;
            }
            if (rd.done) break;
            buf += dec.decode(rd.value, { stream: true });
            for (;;) {
                var nl = buf.indexOf(String.fromCharCode(10));
                if (nl < 0) break;
                var line = buf.slice(0, nl).trim();
                buf = buf.slice(nl + 1);
                if (!line) continue;
                var frame = JSON.parse(line);
                if (frame.error) throw new Error(frame.error);
                if (gen !== loadGeneration) {
                    try { reader.cancel(); } catch (_) {}
                    return;
                }
                applyViewerMarkdownHtml(frame.html || '', !!frame.done);
                if (frame.done) return;
            }
        }
    }

    async function renderPreview(path, markdown, gen) {
        var maxAttempts = 3;
        var lastErr;
        for (var a = 0; a < maxAttempts; a++) {
            if (gen !== loadGeneration) return;
            try {
                if (a > 0) {
                    await new Promise(function (r) { setTimeout(r, 400 + a * 350); });
                    if (gen !== loadGeneration) return;
                }
                await renderPreviewOnce(path, markdown, gen);
                return;
            } catch (e) {
                lastErr = e;
                if (gen !== loadGeneration) return;
                if (a + 1 >= maxAttempts || !isTransientNetworkError(e)) throw e;
            }
        }
        throw lastErr;
    }

    async function loadNote(path, pushHistory) {
        if (pushHistory && new URLSearchParams(location.search).get('note') !== path) {
            history.pushState(null, '', noteUrl(path));
        }
        window.scrollTo(0, 0);
        loadGeneration++;
        var gen = loadGeneration;
        setMsg('');
        currentPath = path;
        currentLabel.textContent = path;
        currentLabel.title = path;
        noteTitle.textContent = path.split('/').pop().replace(/\\.md$/i, '');
        btnEdit.disabled = true;
        markCurrentResult();
        setMode('view');
        viewer.innerHTML = '<p class="online-loading">加载…</p>';
        viewer.classList.remove('hidden');
        try {
            var res = await fetch('/online/api/note?path=' + encodeURIComponent(path));
            var data = await res.json();
            if (gen !== loadGeneration) return;
            if (!res.ok) throw new Error(data.error || res.statusText);
            editor.value = data.content || '';
            btnEdit.disabled = false;
            setMode('view');
        } catch (e) {
            if (gen !== loadGeneration) return;
            viewer.innerHTML = '';
            setMsg('读取失败：' + e.message, 'err');
            currentPath = '';
            currentLabel.textContent = '';
            currentLabel.title = '';
            markCurrentResult();
            setMode('none');
            return;
        }
        try {
            await renderPreview(path, editor.value, gen);
        } catch (e) {
            if (gen !== loadGeneration) return;
            setMsg('预览中断，正在重试…', '');
            viewer.innerHTML = '<p class="online-loading">恢复预览…</p>';
            await new Promise(function (r) { setTimeout(r, 500); });
            if (gen !== loadGeneration) return;
            loadGeneration++;
            var g2 = loadGeneration;
            try {
                await renderPreview(path, editor.value, g2);
                setMsg('', '');
            } catch (e2) {
                if (g2 !== loadGeneration) return;
                setMsg('预览失败：' + e2.message + '（亮屏后将自动再试）', 'err');
                viewer.innerHTML = '<p class="online-loading">预览未加载</p>';
            }
        }
    }

    searchForm.onsubmit = function (event) {
        event.preventDefault();
        search();
    };
    q.addEventListener('input', function () {
        clearTimeout(searchTimer);
        if (searchRequest) searchRequest.abort();
        searchTimer = setTimeout(search, 200);
    });

    btnView.onclick = async function () {
        if (!currentPath) return;
        loadGeneration++;
        var gen = loadGeneration;
        setMode('view');
        viewer.innerHTML = '<p class="online-loading">渲染…</p>';
        try {
            await renderPreview(currentPath, editor.value, gen);
        } catch (e) {
            if (gen !== loadGeneration) return;
            setMsg('渲染失败：' + e.message, 'err');
        }
    };

    btnEdit.onclick = function () {
        if (!currentPath) return;
        setMode('edit');
    };

    btnSave.onclick = async function () {
        if (!currentPath) return;
        setMsg('');
        var savedPath = currentPath;
        var saveGeneration = loadGeneration;
        btnSave.disabled = true;
        try {
            var res = await fetch('/online/api/note', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: savedPath, content: editor.value })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) throw new Error(data.error || res.statusText);
            if (saveGeneration !== loadGeneration) return;
            setMsg('已保存', 'ok');
            setMode('view');
            viewer.innerHTML = '<p class="online-loading">渲染…</p>';
            loadGeneration++;
            var gen = loadGeneration;
            try {
                await renderPreview(currentPath, editor.value, gen);
            } catch (re) {
                if (gen !== loadGeneration) return;
                setMsg('已保存，但预览渲染失败：' + re.message, 'err');
            }
        } catch (e) {
            if (saveGeneration === loadGeneration) setMsg('保存失败：' + e.message, 'err');
        } finally {
            btnSave.disabled = false;
        }
    };

    viewer.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var taBtn = t.closest('[data-nc-online-fname]');
        if (taBtn && currentPath) {
            var container = taBtn.closest('.textarea-container');
            if (container) {
                e.preventDefault();
                e.stopPropagation();
                var area = container.querySelector('textarea.code_block_textarea');
                if (!area) {
                    area = container.querySelector('textarea:not(.nc-ta-block-meta)');
                }
                var textareaVal = area ? area.value : '';
                var fname = taBtn.getAttribute('data-nc-online-fname') || '';
                var ps = taBtn.getAttribute('data-nc-online-params');
                var params;
                if (ps) {
                    try { params = JSON.parse(ps); } catch (_) { params = undefined; }
                }
                var meta = container.querySelector('textarea.nc-ta-block-meta');
                var src = meta ? meta.value : '';
                if (fname === 'clear_area') {
                    if (area) {
                        area.value = '';
                        setMsg('', '');
                    }
                    return;
                }
                if (fname === 'copy_area') {
                    if (area) {
                        area.select();
                        if (navigator.clipboard && navigator.clipboard.writeText) {
                            navigator.clipboard.writeText(area.value).then(function () {
                                setMsg('已复制', 'ok');
                            }).catch(function () {
                                setMsg('复制失败', 'err');
                            });
                        } else {
                            try {
                                document.execCommand('copy');
                                setMsg('已复制', 'ok');
                            } catch (x) {
                                setMsg('复制失败', 'err');
                            }
                        }
                    }
                    return;
                }
                if (fname === 'log_area') {
                    console.log('[Online textarea]', textareaVal);
                    setMsg('已输出到控制台', 'ok');
                    return;
                }
                setMsg('处理中…', '');
                fetch('/online/api/textarea-exec', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        path: currentPath,
                        fname: fname,
                        textareaValue: textareaVal,
                        source: src,
                        params: params,
                        from_online: true,
                    })
                })
                    .then(function (res) { return res.json().then(function (d) { return { res: res, d: d }; }); })
                    .then(function (x) {
                        if (!x.res.ok) {
                            setMsg(x.d.error || '请求失败', 'err');
                            return;
                        }
                        var d = x.d;
                        if (area && d.newValue !== undefined && d.newValue !== null) {
                            area.value = String(d.newValue);
                        }
                        if (d.notice) {
                            setMsg(d.notice, 'ok');
                        } else if (Object.prototype.hasOwnProperty.call(d, 'tplResult') && Array.isArray(d.tplResult)) {
                            var lines = d.tplResult.map(function (item) {
                                if (item === null || item === undefined) return '';
                                if (typeof item === 'string') return item;
                                try { return JSON.stringify(item); } catch (e) { return String(item); }
                            });
                            var nonEmpty = lines.filter(function (s) { return String(s).length > 0; });
                            if (nonEmpty.length) {
                                setMsg(nonEmpty.join('\\n---\\n'), 'ok');
                            } else {
                                setMsg('已执行（模板无文本输出）', 'ok');
                            }
                        } else {
                            setMsg('', '');
                        }
                    })
                    .catch(function (err) {
                        setMsg(err.message || '请求失败', 'err');
                    });
                return;
            }
        }
        var a = t.closest('a.internal-link');
        if (!a || !currentPath) return;
        e.preventDefault();
        var href = a.getAttribute('href') || '';
        if (!href) return;
        var from = currentPath;
        var generation = loadGeneration;
        fetch('/online/api/resolve-link?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(href))
            .then(async function (res) {
                var data = await res.json();
                if (!res.ok || !data.path) throw new Error(data.error || '找不到链接的笔记');
                if (generation === loadGeneration) loadNote(data.path, true);
            })
            .catch(function (err) {
                if (generation === loadGeneration) setMsg(err.message, 'err');
            });
    });

    async function goHomeNote(pushHistory) {
        if (!homeEntryQuery) return;
        var generation = ++loadGeneration;
        try {
            if (!homeEntryPath) {
                var res = await fetch('/online/api/resolve-note?name=' + encodeURIComponent(homeEntryQuery));
                var data = await res.json();
                if (!res.ok || !data.path) throw new Error(data.error || '找不到入口笔记');
                homeEntryPath = data.path;
            }
            if (generation === loadGeneration) loadNote(homeEntryPath, pushHistory);
        } catch (err) {
            if (generation === loadGeneration) setMsg(err.message, 'err');
        }
    }

    btnHome.onclick = function () { goHomeNote(true); };

    var bootParams = new URLSearchParams(window.location.search);
    var bootFilename = bootParams.get('filename');
    homeEntryQuery = (bootFilename || bootParams.get('path') || '').trim();
    btnHome.classList.toggle('hidden', !homeEntryQuery);
    var selectedNote = bootParams.get('note');
    if ((bootFilename && bootFilename.trim()) || (selectedNote && narrowScreen.matches)) {
        setFinderCollapsed(true);
    }
    if (selectedNote) loadNote(selectedNote);
    else goHomeNote(false);
    q.value = bootParams.get('query') || '';
    search();

    window.addEventListener('popstate', function () {
        var path = new URLSearchParams(location.search).get('note');
        if (path) loadNote(path);
        else if (homeEntryQuery) goHomeNote(false);
        else {
            loadGeneration++;
            currentPath = '';
            currentLabel.textContent = '';
            currentLabel.title = '';
            setMsg('');
            markCurrentResult();
            setMode('none');
            setFinderCollapsed(false);
        }
    });

    var resumePreviewTimer = null;
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') return;
        if (!currentPath || mode !== 'view' || btnEdit.disabled) return;
        clearTimeout(resumePreviewTimer);
        resumePreviewTimer = setTimeout(function () {
            if (!currentPath || mode !== 'view' || btnEdit.disabled) return;
            var hasRendered = !!viewer.querySelector('.markdown-rendered');
            var loadEl = viewer.querySelector('.online-loading');
            if (hasRendered && !loadEl) return;
            loadGeneration++;
            var g = loadGeneration;
            var p = currentPath;
            var md = editor.value;
            viewer.innerHTML = '<p class="online-loading">恢复预览…</p>';
            setMsg('', '');
            renderPreview(p, md, g).catch(function (err) {
                if (g !== loadGeneration) return;
                setMsg('恢复失败：' + err.message, 'err');
            });
        }, 400);
    });
})();
    </script>
</body>
</html>`;
