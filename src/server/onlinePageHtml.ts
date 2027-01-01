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
        .topbar-action { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; }
        .topbar-icon { width: 1.1rem; height: 1.1rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
        .note-outline { position: fixed; z-index: 3; inset-inline-end: max(1rem, env(safe-area-inset-right)); bottom: max(1rem, env(safe-area-inset-bottom)); }
        .note-outline summary, .note-outline ol {
            background: var(--surface);
            background: color-mix(in srgb, var(--surface) 86%, transparent);
            backdrop-filter: blur(12px);
            border: 1px solid var(--line);
            box-shadow: 0 0.4rem 1.3rem #141e1926;
        }
        .note-outline summary { cursor: pointer; color: var(--ink); padding: 0.45rem 0.75rem; border-radius: 0.65rem; }
        .note-outline ol {
            position: absolute; inset-inline-end: 0; bottom: 100%;
            width: min(20rem, calc(100vw - 2rem)); max-height: min(22rem, 58dvh);
            margin: 0; padding: 0.4rem; list-style: none; overflow: auto; overscroll-behavior: contain;
            border-radius: 0.8rem 0.8rem 0 0.8rem;
        }
        .note-outline button {
            width: 100%; border: 0; background: transparent; text-align: start; overflow-wrap: anywhere;
            padding-inline-start: calc(0.5rem + var(--outline-depth) * 0.8rem);
        }
        .note-outline button:hover, .note-outline button:focus-visible { background: var(--selected); }
        #viewer :is(h1, h2, h3, h4, h5, h6, [data-block-id]) { scroll-margin-top: 5rem; }
        #viewer .touch-note-preview { display: none; }
        #viewer .touch-note-preview::before { content: "▤"; }
        @media (pointer: coarse), (hover: none) {
            #viewer .touch-note-preview { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; margin-inline: 0.2rem; vertical-align: middle; }
            #viewer a[data-nc-preview-path] .note-preview-icon { display: none; }
        }
        .note-history { display: flex; gap: 0.25rem; }
        .note-history button { display: grid; place-items: center; width: 2rem; height: 2rem; padding: 0; font-size: 1.15rem; line-height: 1; }
        .current { flex: 1; min-width: 0; display: flex; align-items: center; gap: 0.15rem; overflow-x: auto; padding: 0.2rem; white-space: nowrap; color: var(--muted); font-size: 0.85rem; }
        .current > * { flex: none; }
        .current button { border: 0; padding: 0.3rem 0.35rem; color: var(--accent); }
        .layout { display: grid; grid-template-columns: minmax(15rem, 19rem) minmax(0, 1fr); gap: clamp(1rem, 3vw, 2.5rem); align-items: start; padding-block: 1.5rem 3rem; }
        .layout.collapsed { grid-template-columns: minmax(0, 1fr); }
        .finder { position: sticky; top: 5.5rem; display: flex; flex-direction: column; max-height: calc(100dvh - 6.5rem); }
        .collapsed .finder { display: none; }
        .finder-backdrop, .finder-drawer-header { display: none; }
        .row, .toolbar { display: flex; gap: 0.5rem; align-items: center; }
        .toolbar { margin-bottom: 1rem; }
        .toolbar:not(:has(:not(.hidden))) { display: none; }
        input[type="search"], button { font: inherit; border-radius: 0.55rem; border: 1px solid var(--line); }
        input[type="search"] { flex: 1; min-width: 0; width: 100%; padding: 0.55rem 0.7rem; background: var(--surface); color: inherit; }
        button { padding: 0.45rem 0.75rem; cursor: pointer; color: inherit; background: var(--surface); }
        button:hover, :is(#results, #starredNotes) a:hover, :is(#results, #starredNotes) a[aria-current="page"], #btnToggleFinder[aria-expanded="true"], #btnToggleGraph[aria-expanded="true"] { background: var(--selected); }
        button.primary { background: #256043; color: white; border-color: transparent; }
        button:disabled { opacity: 0.55; cursor: not-allowed; }
        :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
        #resultStatus { color: var(--muted); font-size: 0.8rem; margin: 0.9rem 0 0.4rem; }
        #results { list-style: none; padding: 0.15rem; margin: 0; max-height: calc(100dvh - 11rem); overflow: auto; }
        :is(#results, #starredNotes) a, #results button { display: block; padding: 0.6rem 0.7rem; border-radius: 0.55rem; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
        #btnStar, .starred-remove { font-size: 1.15rem; line-height: 1; }
        #btnStar[aria-pressed="true"], .starred-remove { color: light-dark(#865900, #ffce67); }
        #starredSection { flex-shrink: 0; margin-top: 0.85rem; }
        #starredTitle { margin: 0 0 0.35rem; color: var(--muted); font-size: 0.8rem; }
        #starredNotes { list-style: none; margin: 0; padding: 0.15rem; max-height: min(11rem, 25dvh); overflow: auto; }
        #starredNotes li { display: flex; align-items: center; gap: 0.25rem; }
        #starredNotes a { flex: 1; min-width: 0; }
        .starred-remove { border-color: transparent; background: transparent; padding: 0.4rem; }
        #results button { width: 100%; text-align: start; border: 0; background: transparent; color: var(--accent); }
        #results button:hover { background: var(--selected); }
        .path { display: block; font-size: 0.75rem; color: var(--muted); }
        .panel { width: 100%; max-width: 58rem; justify-self: center; min-width: 0; min-height: 14rem; border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); padding: clamp(1rem, 4vw, 3rem); }
        #noteTitle { margin: 0 0 1rem; font-size: clamp(1.55rem, 3vw, 2.5rem); line-height: 1.2; overflow-wrap: anywhere; }
        .reader-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.65rem; }
        #btnDownloadHtml { flex: none; padding: 0.35rem 0.6rem; font-size: 0.8rem; }
        .exported-note { margin: 1rem auto; width: min(100% - 2rem, 58rem); }
        #emptyNote { color: var(--muted); }
        .note-graph {
            position: sticky; top: 5.5rem; min-width: 0; max-height: calc(100dvh - 6.5rem); overflow: auto;
            border: 1px solid var(--line); border-radius: 0.65rem; background: var(--surface);
            --graph-inbound: #2563a8; --graph-outbound: #9c4a10; --graph-reciprocal: #7848a2;
        }
        @media (prefers-color-scheme: dark) {
            .note-graph { --graph-inbound: #8bc5ff; --graph-outbound: #ffb871; --graph-reciprocal: #d8afff; }
        }
        .note-graph-title { margin: 0; padding: 0.55rem 0.8rem; color: var(--accent); font-size: 1rem; }
        @media (min-width: 1000px) {
            .layout:has(.note-graph:not(.hidden)) { grid-template-columns: minmax(13rem, 17rem) minmax(0, 1fr) minmax(12rem, 16rem); }
            .layout.collapsed:has(.note-graph:not(.hidden)) { grid-template-columns: minmax(0, 1fr) minmax(12rem, 16rem); }
        }
        @media (max-width: 999px) {
            .note-graph {
                position: fixed; z-index: 2; inset: 4.75rem 1rem auto auto;
                width: min(17rem, calc(100% - 2rem)); box-shadow: 0 0.6rem 2rem #141e1930;
            }
        }
        .note-graph.expanded {
            position: fixed; z-index: 3; inset: 4.75rem 1rem auto auto;
            width: min(54rem, calc(100% - 2rem)); box-shadow: 0 0.6rem 2rem #141e1940;
        }
        .note-graph.expanded .graph-map { height: min(40rem, 72dvh); }
        .graph-status { margin: 0; padding: 0 0.8rem 0.65rem; color: var(--muted); font-size: 0.85rem; }
        .graph-status:empty { display: none; }
        .graph-tools { display: flex; align-items: center; justify-content: space-between; gap: 0.3rem; padding: 0 0.6rem 0.55rem; }
        .graph-tools span { font-size: 0.75rem; color: var(--muted); }
        .graph-tools button { padding: 0.2rem 0.45rem; font-size: 0.75rem; }
        .graph-map {
            position: relative; height: min(23rem, 64dvh); overflow: hidden; border-top: 1px solid var(--line);
            background: var(--background); cursor: grab; touch-action: none; user-select: none;
            --graph-edge: light-dark(#687e71, #98b2a3);
        }
        .graph-map.dragging { cursor: grabbing; }
        .graph-edges, .graph-nodes { position: absolute; inset: 0; pointer-events: none; }
        .graph-node {
            position: absolute; width: 128px; height: 34px; transform: translate(-50%, -7px);
            display: grid; grid-template-rows: 14px 1fr; justify-items: center; gap: 2px;
            color: var(--ink); text-decoration: none; font-size: 13px; line-height: 1.2;
        }
        a.graph-node > * { pointer-events: auto; }
        .graph-dot { align-self: center; width: 9px; height: 9px; border-radius: 50%; background: var(--graph-edge); }
        .graph-node-label {
            align-self: start; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            padding: 1px 3px; background: var(--background); border-radius: 0.2rem;
        }
        .graph-node.label-above .graph-node-label { position: absolute; bottom: 100%; }
        .graph-current .graph-dot, a.graph-node:hover .graph-dot, a.graph-node:focus-visible .graph-dot { background: var(--accent); }
        .graph-current .graph-dot { width: 14px; height: 14px; }
        .graph-current .graph-node-label { font-weight: 700; }
        .graph-node.label-hidden .graph-node-label { opacity: 0; pointer-events: none; }
        .graph-node:hover, .graph-node:focus-visible { z-index: 1; }
        a.graph-node.label-hidden:hover .graph-node-label, a.graph-node.label-hidden:focus-visible .graph-node-label {
            opacity: 1; pointer-events: auto;
        }
        a.graph-node:hover .graph-node-label, a.graph-node:focus-visible .graph-node-label { background: var(--selected); color: var(--accent); }
        .graph-link-list { border-top: 1px solid var(--line); padding: 0.55rem 0.8rem; font-size: 0.85rem; }
        .graph-link-list summary { cursor: pointer; color: var(--accent); font-weight: 600; }
        .graph-link-list h3 { font-size: inherit; margin: 0.65rem 0 0.25rem; }
        .graph-link-list ul { margin: 0; padding-inline-start: 1rem; }
        .graph-link-list a { display: block; padding-block: 0.18rem; color: inherit; overflow-wrap: anywhere; }
        @media (max-width: 700px) {
            .topbar-inner { width: calc(100% - 1rem); min-height: 0; padding-block: 0.35rem; flex-wrap: wrap; gap: 0.25rem; }
            #btnStar, .note-history button { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; padding: 0; }
            .topbar-inner .current { order: 1; flex: 1 0 100%; }
            .topbar-inner .current:empty { display: none; }
            .layout { grid-template-columns: minmax(0, 1fr); padding-top: 1rem; }
            .finder {
                position: fixed; z-index: 6; inset-block: 0; inset-inline-start: 0;
                width: min(23rem, calc(100vw - 2.25rem)); max-height: none; overflow-y: auto;
                padding: max(0.8rem, env(safe-area-inset-top)) 0.85rem max(0.8rem, env(safe-area-inset-bottom));
                background: var(--surface); border-inline-end: 1px solid var(--line); box-shadow: 0 0 2rem #141e1940;
                overscroll-behavior: contain;
            }
            .finder-drawer-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.65rem; }
            .finder-drawer-header button { width: 2.5rem; height: 2.5rem; padding: 0; font-size: 1.25rem; }
            .layout:not(.collapsed) .finder-backdrop { display: block; position: fixed; z-index: 5; inset: 0; background: #11191465; }
            body:has(.layout:not(.collapsed)) { overflow: hidden; }
            body:has(.layout:not(.collapsed)) #linkPreview { z-index: 7; }
            #results { max-height: none; min-height: 0; }
        }
        /* 在线预览：结构由 MarkdownRenderer 生成，样式接近 Obsidian 阅读视图 */
        :is(#viewer, #linkPreviewBody).obsidian-online-render {
            overflow-wrap: anywhere; margin: 0;
            font-size: 16px; line-height: 1.75; text-align: left;
            --on-text: #1e1e1e; --on-muted: #5c5c5c; --on-border: #d4d4d4; --on-code-bg: #f3f3f3; --on-link: #0969da;
            --syntax-comment: #586069; --syntax-keyword: #a01b43; --syntax-string: #166339;
            --syntax-number: #1456a0; --syntax-name: #6940a4; --syntax-punctuation: #49515b;
        }
        @media (prefers-color-scheme: dark) {
            :is(#viewer, #linkPreviewBody).obsidian-online-render {
                --on-text: #dcddde; --on-muted: #a0a4a8; --on-border: #3d3d3d; --on-code-bg: #2a2a2a; --on-link: #79c0ff;
                --syntax-comment: #acb5c0; --syntax-keyword: #ff91ad; --syntax-string: #a0d8ab;
                --syntax-number: #8dc5ff; --syntax-name: #cbb2ff; --syntax-punctuation: #bbc5d0;
            }
        }
        :is(#viewer, #linkPreviewBody).obsidian-online-render { color: var(--on-text); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-loading { color: var(--on-muted); margin: 0.25rem 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .markdown-rendered > :first-child { margin-top: 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .markdown-rendered > :last-child { margin-bottom: 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render p { margin: 0.65em 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render h1 { font-size: 1.75em; font-weight: 600; margin: 0.75em 0 0.4em; line-height: 1.25; border-bottom: 1px solid var(--on-border); padding-bottom: 0.2em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render h2 { font-size: 1.45em; font-weight: 600; margin: 0.7em 0 0.35em; line-height: 1.3; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render h3 { font-size: 1.2em; font-weight: 600; margin: 0.65em 0 0.3em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render h4, :is(#viewer, #linkPreviewBody).obsidian-online-render h5, :is(#viewer, #linkPreviewBody).obsidian-online-render h6 { font-weight: 600; margin: 0.55em 0 0.25em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render ul, :is(#viewer, #linkPreviewBody).obsidian-online-render ol { margin: 0.55em 0; padding-left: 1.45em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render li { margin: 0.2em 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render blockquote { margin: 0.6em 0; padding: 0 0 0 0.9em; border-left: 3px solid var(--on-border); color: var(--on-muted); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render hr { border: none; border-top: 1px solid var(--on-border); margin: 1em 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; padding: 0.12em 0.35em; border-radius: 4px; background: var(--on-code-bg); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render pre { margin: 0.65em 0; padding: 0.75rem 1rem; border-radius: 6px; background: var(--on-code-bg); overflow: auto; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render pre code { padding: 0; background: none; font-size: 0.85em; }
        .obsidian-online-render .online-code-block {
            min-width: 0; margin: 1em 0; overflow: hidden;
            border: 1px solid var(--on-border); border-radius: 0.7rem; background: var(--on-code-bg);
        }
        .obsidian-online-render .online-code-bar {
            display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;
            min-height: 2.15rem; padding: 0.15rem 0.5rem 0.15rem 0.9rem;
            border-bottom: 1px solid var(--on-border); color: var(--on-muted);
            font-size: 0.75rem; font-weight: 600; letter-spacing: 0.02em;
        }
        .obsidian-online-render .online-code-bar::before { content: attr(data-language); }
        .obsidian-online-render summary.online-code-bar { display: list-item; position: relative; cursor: pointer; padding-inline-end: 2.7rem; line-height: 1.8rem; }
        .obsidian-online-render .online-frontmatter:not([open]) .online-code-bar { border-bottom: 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-frontmatter > pre { display: block !important; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-code-block pre {
            margin: 0; padding: 0.85rem 1rem; border-radius: 0; overflow-x: auto;
            font: 0.875rem/1.65 ui-monospace, SFMono-Regular, Consolas, monospace;
            white-space: pre; overflow-wrap: normal; tab-size: 4;
        }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-code-block pre code {
            font: inherit; white-space: inherit; tab-size: inherit;
        }
        .obsidian-online-render pre .token:is(.comment, .prolog, .doctype, .cdata) { color: var(--syntax-comment); }
        .obsidian-online-render pre .token:is(.keyword, .atrule, .tag, .important, .deleted) { color: var(--syntax-keyword); }
        .obsidian-online-render pre .token:is(.string, .char, .attr-value, .regex, .inserted) { color: var(--syntax-string); }
        .obsidian-online-render pre .token:is(.number, .boolean, .constant, .symbol) { color: var(--syntax-number); }
        .obsidian-online-render pre .token:is(.function, .class-name, .property, .attr-name, .selector, .builtin) { color: var(--syntax-name); }
        .obsidian-online-render pre .token:is(.operator, .punctuation) { color: var(--syntax-punctuation); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-copy-source { position: relative; padding-inline-end: 2.4rem; }
        #viewer .online-copy { position: absolute; inset-block-start: 0.28rem; inset-inline-end: 0.28rem; width: 1.8rem; height: 1.8rem; padding: 0; border-radius: 0.35rem; color: var(--muted); line-height: 1; }
        #viewer .online-code-bar .online-copy { position: relative; inset: auto; flex: none; }
        #viewer summary.online-code-bar .online-copy { position: absolute; inset-block-start: 0.15rem; inset-inline-end: 0.5rem; }
        #viewer .online-copy::before, #viewer .online-copy::after { content: ""; position: absolute; width: 0.53rem; height: 0.63rem; border: 1px solid currentColor; border-radius: 0.13rem; }
        #viewer .online-copy::before { top: 0.39rem; left: 0.72rem; }
        #viewer .online-copy::after { top: 0.59rem; left: 0.52rem; background: var(--surface); }
        #viewer .online-copy[data-copied]::before { content: "✓"; inset: 0; width: auto; height: auto; border: none; display: grid; place-items: center; }
        #viewer .online-copy[data-copied]::after { content: none; }
        .clipboard-buffer { position: fixed; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render a[href] { color: var(--on-link); text-decoration: underline; text-underline-offset: 0.18em; }
        #viewer.obsidian-online-render a[data-nc-preview-path] {
            color: var(--accent); background: var(--selected); border-radius: 0.25em;
            padding: 0.04em 0.28em; text-decoration: none; font-weight: 500; box-decoration-break: clone;
        }
        #viewer.obsidian-online-render a[data-nc-preview-path]:hover { text-decoration: underline; }
        .note-preview-icon {
            display: inline-block; position: relative; width: 0.72em; height: 0.88em;
            margin-inline-end: 0.35em; border: 1px solid currentColor; border-radius: 0.14em;
            vertical-align: -0.06em;
        }
        .note-preview-icon::after {
            content: ""; position: absolute; inset: 40% 22% auto; border-top: 1px solid currentColor;
        }
        :is(#viewer, #linkPreviewBody).obsidian-online-render img { max-width: 100%; height: auto; border-radius: 4px; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render table { display: block; overflow-x: auto; border-collapse: collapse; width: 100%; margin: 0.65em 0; font-size: 0.95em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render th, :is(#viewer, #linkPreviewBody).obsidian-online-render td { border: 1px solid var(--on-border); padding: 0.35em 0.55em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render th { background: var(--on-code-bg); font-weight: 600; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .callout { margin: 0.65em 0; padding: 0.5em 0.75em; border-radius: 6px; border: 1px solid var(--on-border); background: var(--on-code-bg); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .callout-title { font-weight: 600; margin-bottom: 0.35em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .callout-icon { display: inline-flex; vertical-align: middle; margin-inline-end: 0.4em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .callout-icon svg { width: 1em; height: 1em; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .callout-title-inner { display: inline; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-callout > summary { display: list-item; cursor: pointer; margin-bottom: 0; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .online-callout[open] > .callout-content { display: block !important; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .task-list-item-checkbox { margin-right: 0.4em; }
        #viewer .task-list-item-checkbox[data-nc-task-line]:enabled { cursor: pointer; accent-color: var(--accent); }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .textarea-container textarea.code_block_textarea { pointer-events: auto; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render .code_block_textarea_btn_container { pointer-events: auto; }
        :is(#viewer, #linkPreviewBody).obsidian-online-render button.code_block_textarea_btn { cursor: pointer; }
        .editor-workspace { border: 1px solid var(--line); border-radius: 0.8rem; overflow: hidden; background: var(--surface); }
        .editor-tools { display: flex; gap: 0.3rem; flex-wrap: wrap; padding: 0.45rem; border-bottom: 1px solid var(--line); background: var(--background); }
        .editor-tools button { min-width: 2rem; padding: 0.3rem 0.55rem; font-size: 0.82rem; }
        #editor, .editor-search-measure { padding: 1rem; font: 0.95rem/1.7 ui-monospace, Consolas, monospace; tab-size: 4; white-space: pre-wrap; overflow-wrap: break-word; }
        #editor { display: block; width: 100%; height: 55dvh; min-height: 17rem; border: 0; resize: vertical; color: var(--ink); background: var(--surface); }
        #editor:focus-visible { outline-offset: -2px; }
        .editor-search-measure { position: fixed; top: 0; left: 0; visibility: hidden; pointer-events: none; }
        .editor-find { display: grid; gap: 0.4rem; padding: 0.55rem; border-bottom: 1px solid var(--line); background: var(--background); }
        .editor-find-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; }
        .editor-find input { flex: 1 1 9rem; min-width: 0; padding: 0.35rem 0.55rem; border: 1px solid var(--line); border-radius: 0.45rem; font: inherit; background: var(--surface); color: var(--ink); }
        .editor-find button { padding: 0.35rem 0.55rem; font-size: 0.8rem; }
        #editorFindStatus { margin: 0; color: var(--muted); font-size: 0.75rem; }
        .editor-status { margin: 0; padding: 0.4rem 0.75rem; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.75rem; }
        @media (max-width: 360px) {
            .topbar-inner, .note-history { gap: 0.125rem; }
            .topbar-action, #btnStar, .note-history button { width: 2.25rem; }
        }
        .create-dialog { width: min(25rem, calc(100% - 2rem)); padding: 1.2rem; border: 1px solid var(--line); border-radius: 0.8rem; color: var(--ink); background: var(--surface); }
        .create-dialog::backdrop { background: #11191465; }
        .create-dialog h2 { margin: 0 0 0.85rem; font-size: 1.2rem; }
        .create-dialog label { display: block; margin-top: 0.65rem; }
        .create-dialog input { width: 100%; margin-top: 0.25rem; padding: 0.55rem; border: 1px solid var(--line); border-radius: 0.55rem; font: inherit; color: inherit; background: var(--surface); }
        .create-dialog-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.8rem; }
        .msg { font-size: 0.9rem; margin-top: 0.5rem; white-space: pre-wrap; word-break: break-word; max-height: 45vh; overflow: auto; }
        .msg:empty { display: none; }
        .msg.err { color: #c22; }
        .msg.ok { color: #2a7; }
        .hidden { display: none !important; }
        #linkPreview {
            position: fixed; z-index: 4; left: var(--preview-x); top: var(--preview-y);
            width: min(27rem, calc(100vw - 1rem)); max-height: min(23rem, 55vh);
            overflow: auto; overscroll-behavior: contain; padding: 0.85rem 1rem;
            border: 1px solid var(--line); border-radius: 0.8rem; background: var(--surface);
            box-shadow: 0 0.6rem 2rem #141e1950;
        }
        #linkPreview.preview-following { pointer-events: none; }
        #linkPreviewTitle { margin: 0 0 0.5rem; font-size: 1rem; overflow-wrap: anywhere; }
        #linkPreviewBody.obsidian-online-render { font-size: 0.9rem; }
    </style>
</head>
<body>
    <header id="onlineTopbar" class="topbar">
        <div class="topbar-inner">
            <nav class="note-history" aria-label="笔记浏览历史">
                <button type="button" id="btnBack" title="返回前一篇笔记" aria-label="返回前一篇笔记" disabled>←</button>
                <button type="button" id="btnForward" title="前进到下一篇笔记" aria-label="前进到下一篇笔记" disabled>→</button>
            </nav>
            <button type="button" id="btnToggleFinder" class="topbar-action" aria-label="笔记" title="笔记" aria-expanded="true" aria-controls="finder">
                <svg class="topbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>
            </button>
            <button type="button" id="btnHome" class="topbar-action hidden" aria-label="入口笔记" title="入口笔记">
                <svg class="topbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/></svg>
            </button>
            <nav class="current" id="currentLabel" aria-label="笔记路径"></nav>
            <button type="button" id="btnStar" class="hidden" aria-label="星标笔记" aria-pressed="false" title="添加星标">☆</button>
            <button type="button" id="btnToggleGraph" class="topbar-action hidden" aria-label="图谱" title="图谱" aria-expanded="false" aria-controls="noteGraph">
                <svg class="topbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 11 8-5m-8 7 8 5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/></svg>
            </button>
            <button type="button" id="btnEdit" class="topbar-action hidden" aria-label="编辑" title="编辑">
                <svg class="topbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/></svg>
            </button>
            <button type="button" id="btnCreateNote" class="topbar-action" aria-label="新建笔记" title="新建笔记">
                <svg class="topbar-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            </button>
        </div>
    </header>
    <div id="layout" class="layout">
        <div id="finderBackdrop" class="finder-backdrop" aria-hidden="true"></div>
        <aside id="finder" class="finder" aria-label="浏览笔记">
            <div class="finder-drawer-header">
                <strong>笔记</strong>
                <button type="button" id="btnCloseFinder" aria-label="关闭笔记侧栏">×</button>
            </div>
            <form id="searchForm" class="row" role="search">
                <input type="search" id="q" aria-label="搜索笔记" aria-keyshortcuts="Control+K Meta+K" title="搜索笔记（Ctrl+K / ⌘K）" placeholder="搜索标题或路径" autocomplete="off">
                <button type="submit">搜索</button>
            </form>
            <section id="starredSection" class="hidden" aria-labelledby="starredTitle">
                <h2 id="starredTitle">星标笔记</h2>
                <ul id="starredNotes"></ul>
            </section>
            <p id="resultStatus" role="status" tabindex="-1"></p>
            <ul id="results" aria-label="目录和笔记列表"></ul>
        </aside>
        <main id="readerPanel" class="panel">
            <p id="emptyNote">从列表选择一篇笔记，或搜索标题和路径。</p>
            <div class="reader-heading">
                <h1 id="noteTitle" class="hidden" tabindex="-1"></h1>
                <button type="button" id="btnDownloadHtml" class="hidden" title="下载当前笔记为 HTML" disabled>下载 HTML</button>
            </div>
            <div class="toolbar">
                <button type="button" class="hidden" id="btnView">预览</button>
                <button type="button" class="primary hidden" id="btnSave" title="保存（Ctrl+S / ⌘S）">保存</button>
                <button type="button" class="hidden" id="btnDiscard">放弃修改</button>
            </div>
            <p class="msg" id="msg" role="status"></p>
            <details id="noteOutline" class="note-outline hidden">
                <summary>大纲</summary>
                <ol id="outlineList"></ol>
            </details>
            <div id="viewer" class="markdown-preview-view obsidian-online-render hidden" role="document"></div>
            <div id="editorWorkspace" class="editor-workspace hidden">
                <div class="editor-tools" aria-label="Markdown 格式">
                    <button type="button" data-markdown="heading">标题</button>
                    <button type="button" data-markdown="bold" title="粗体（Ctrl+B / ⌘B）">粗体</button>
                    <button type="button" data-markdown="list">列表</button>
                    <button type="button" data-markdown="quote">引用</button>
                    <button type="button" data-markdown="link">双链</button>
                    <button type="button" data-markdown="code">代码块</button>
                    <button type="button" id="btnEditorAttach" title="选择附件，也可以粘贴图片或拖放文件">附件</button>
                    <input type="file" id="editorAttachmentInput" class="hidden" multiple>
                    <button type="button" id="btnEditorFind" aria-expanded="false" aria-controls="editorFindPanel" title="查找与替换（Ctrl+F / ⌘F）">查找替换</button>
                </div>
                <section id="editorFindPanel" class="editor-find hidden" role="search" aria-label="在当前笔记中查找与替换">
                    <div class="editor-find-row">
                        <input type="search" id="editorFind" aria-label="查找文字" placeholder="查找文字" autocomplete="off">
                        <button type="button" id="btnEditorFindPrev" title="上一个匹配" aria-label="上一个匹配" disabled>↑</button>
                        <button type="button" id="btnEditorFindNext" title="下一个匹配" aria-label="下一个匹配" disabled>↓</button>
                        <button type="button" id="btnCloseEditorFind" aria-label="关闭查找替换">×</button>
                    </div>
                    <div class="editor-find-row">
                        <input type="text" id="editorReplace" aria-label="替换为" placeholder="替换为" autocomplete="off">
                        <button type="button" id="btnEditorReplace" disabled>替换当前</button>
                        <button type="button" id="btnEditorReplaceAll" disabled>全部替换</button>
                    </div>
                    <p id="editorFindStatus" role="status"></p>
                </section>
                <textarea id="editor" aria-label="Markdown 正文" placeholder="输入 Markdown 正文…" spellcheck="false"></textarea>
                <p id="editorStatus" class="editor-status"></p>
            </div>
        </main>
        <aside class="note-graph hidden" id="noteGraph" aria-labelledby="noteGraphTitle">
            <h2 class="note-graph-title" id="noteGraphTitle">图谱</h2>
            <p class="graph-status" id="graphStatus" role="status"></p>
            <div id="graphTools" class="graph-tools hidden">
                <button type="button" id="btnExpandGraph" aria-expanded="false">放大</button>
                <span>滚轮缩放</span>
                <button type="button" id="btnResetGraph">重置</button>
            </div>
            <div id="graphMap" class="graph-map hidden" role="group" aria-label="笔记链接图谱">
                <canvas id="graphEdges" class="graph-edges" aria-hidden="true"></canvas>
                <div id="graphNodes" class="graph-nodes"></div>
            </div>
            <details id="graphLinkList" class="graph-link-list hidden">
                <summary id="graphLinkSummary">链接列表</summary>
                <div id="graphLinks"></div>
            </details>
        </aside>
    </div>
    <aside id="linkPreview" class="hidden" aria-labelledby="linkPreviewTitle">
        <h2 id="linkPreviewTitle"></h2>
        <div id="linkPreviewBody" class="obsidian-online-render" aria-live="polite"></div>
    </aside>
    <dialog id="createNoteDialog" class="create-dialog" aria-labelledby="createNoteTitle">
        <form id="createNoteForm">
            <h2 id="createNoteTitle">新建笔记</h2>
            <label>笔记名称<input id="createNoteName" type="text" required autofocus autocomplete="off"></label>
            <label>目标目录<input id="createNoteFolder" type="text" placeholder="留空使用根目录" autocomplete="off"></label>
            <p id="createNoteStatus" class="msg err" role="status"></p>
            <div class="create-dialog-actions">
                <button type="button" id="btnCancelCreate">取消</button>
                <button type="submit" class="primary" id="btnConfirmCreate">创建</button>
            </div>
        </form>
    </dialog>
    <script>
(function () {
    var layout = document.getElementById('layout');
    var btnBack = document.getElementById('btnBack');
    var btnForward = document.getElementById('btnForward');
    var btnToggleFinder = document.getElementById('btnToggleFinder');
    var finder = document.getElementById('finder');
    var btnCloseFinder = document.getElementById('btnCloseFinder');
    var finderBackdrop = document.getElementById('finderBackdrop');
    var onlineTopbar = document.getElementById('onlineTopbar');
    var readerPanel = document.getElementById('readerPanel');
    var q = document.getElementById('q');
    var searchForm = document.getElementById('searchForm');
    var resultStatus = document.getElementById('resultStatus');
    var noteTitle = document.getElementById('noteTitle');
    var btnDownloadHtml = document.getElementById('btnDownloadHtml');
    var noteOutline = document.getElementById('noteOutline');
    var outlineList = document.getElementById('outlineList');
    var outlineSummary = noteOutline.querySelector('summary');
    noteOutline.addEventListener('pointerenter', function (event) {
        if (event.pointerType === 'mouse') noteOutline.open = true;
    });
    noteOutline.addEventListener('pointerleave', function (event) {
        if (event.pointerType === 'mouse') noteOutline.open = false;
    });
    outlineSummary.addEventListener('click', function (event) {
        if (event.pointerType === 'mouse' && noteOutline.open) event.preventDefault();
    });
    var btnDiscard = document.getElementById('btnDiscard');
    var emptyNote = document.getElementById('emptyNote');
    var btnToggleGraph = document.getElementById('btnToggleGraph');
    var noteGraph = document.getElementById('noteGraph');
    var graphStatus = document.getElementById('graphStatus');
    var graphMap = document.getElementById('graphMap');
    var graphTools = document.getElementById('graphTools');
    var graphEdges = document.getElementById('graphEdges');
    var graphNodes = document.getElementById('graphNodes');
    var btnResetGraph = document.getElementById('btnResetGraph');
    var btnExpandGraph = document.getElementById('btnExpandGraph');
    var graphLinkList = document.getElementById('graphLinkList');
    var graphLinkSummary = document.getElementById('graphLinkSummary');
    var graphLinks = document.getElementById('graphLinks');
    var graphRequest;
    var graphOpen = false;
    var searchTimer;
    var finderRequest;
    var narrowScreen = window.matchMedia('(max-width: 700px)');
    var btnHome = document.getElementById('btnHome');
    var results = document.getElementById('results');
    var currentLabel = document.getElementById('currentLabel');
    var btnView = document.getElementById('btnView');
    var btnEdit = document.getElementById('btnEdit');
    var btnStar = document.getElementById('btnStar');
    var starredSection = document.getElementById('starredSection');
    var starredNotes = document.getElementById('starredNotes');
    var btnSave = document.getElementById('btnSave');
    var viewer = document.getElementById('viewer');
    var editor = document.getElementById('editor');
    var editorWorkspace = document.getElementById('editorWorkspace');
    var editorStatus = document.getElementById('editorStatus');
    var btnEditorAttach = document.getElementById('btnEditorAttach');
    var editorAttachmentInput = document.getElementById('editorAttachmentInput');
    var attachmentUploadPath = '';
    var editorFindPanel = document.getElementById('editorFindPanel');
    var btnEditorFind = document.getElementById('btnEditorFind');
    var editorFind = document.getElementById('editorFind');
    var editorReplace = document.getElementById('editorReplace');
    var editorFindStatus = document.getElementById('editorFindStatus');
    var btnEditorFindPrev = document.getElementById('btnEditorFindPrev');
    var btnEditorFindNext = document.getElementById('btnEditorFindNext');
    var btnEditorReplace = document.getElementById('btnEditorReplace');
    var btnEditorReplaceAll = document.getElementById('btnEditorReplaceAll');
    var createNoteDialog = document.getElementById('createNoteDialog');
    var createNoteForm = document.getElementById('createNoteForm');
    var createNoteName = document.getElementById('createNoteName');
    var createNoteFolder = document.getElementById('createNoteFolder');
    var createNoteStatus = document.getElementById('createNoteStatus');
    var btnCancelCreate = document.getElementById('btnCancelCreate');
    var btnConfirmCreate = document.getElementById('btnConfirmCreate');
    var msg = document.getElementById('msg');
    var linkPreview = document.getElementById('linkPreview');
    var linkPreviewTitle = document.getElementById('linkPreviewTitle');
    var linkPreviewBody = document.getElementById('linkPreviewBody');
    var currentPath = '';
    var mode = 'none';
    var taskPreviewReady = false;
    var taskSavePending = false;
    /** 每次打开/重渲染递增，防止慢速 render 流在切换笔记后仍写回 viewer */
    var loadGeneration = 0;
    /** URL ?filename= / ?path= 解析后的库内路径，供 🏠 返回 */
    var homeEntryPath = '';
    /** 与 resolve-note 请求一致的名字（解码后），首次解析失败时点击 🏠 可重试 */
    var homeEntryQuery = '';

    function setFinderCollapsed(collapsed) {
        layout.classList.toggle('collapsed', collapsed);
        btnToggleFinder.setAttribute('aria-expanded', String(!collapsed));
        var drawerOpen = narrowScreen.matches && !collapsed;
        onlineTopbar.inert = drawerOpen;
        readerPanel.inert = drawerOpen;
        noteGraph.inert = drawerOpen;
        if (drawerOpen) {
            finder.setAttribute('role', 'dialog');
            finder.setAttribute('aria-modal', 'true');
        } else {
            finder.removeAttribute('role');
            finder.removeAttribute('aria-modal');
        }
    }

    btnToggleFinder.onclick = function () {
        var opening = layout.classList.contains('collapsed');
        setFinderCollapsed(!opening);
        if (opening) (narrowScreen.matches ? btnCloseFinder : q).focus({ preventScroll: true });
    };

    window.addEventListener('keydown', function (event) {
        if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
            (!event.ctrlKey && !event.metaKey) || event.key.toLowerCase() !== 'k') return;
        event.preventDefault();
        setFinderCollapsed(false);
        q.focus({ preventScroll: true });
        q.select();
    });

    function closeFinderDrawer() {
        if (!narrowScreen.matches || layout.classList.contains('collapsed')) return;
        setFinderCollapsed(true);
        btnToggleFinder.focus({ preventScroll: true });
    }

    btnCloseFinder.onclick = closeFinderDrawer;
    finderBackdrop.onclick = closeFinderDrawer;
    narrowScreen.addEventListener('change', function () {
        setFinderCollapsed(layout.classList.contains('collapsed'));
    });
    finder.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') closeFinderDrawer();
    });

    function setMsg(text, kind) {
        msg.textContent = text || '';
        msg.className = 'msg' + (kind ? ' ' + kind : '');
    }

    function setMode(m) {
        mode = m;
        editorWorkspace.classList.toggle('hidden', m !== 'edit');
        btnDownloadHtml.classList.toggle('hidden', m !== 'view');
        updateStarButton();
        updateDraftControls();
        noteOutline.classList.toggle('hidden', m !== 'view' || !outlineList.childElementCount);
        emptyNote.classList.toggle('hidden', m !== 'none');
        noteTitle.classList.toggle('hidden', m === 'none');
        setGraphVisibility();
        if (m === 'none') {
            updateNoteGraph();
            viewer.innerHTML = '';
            viewer.classList.add('hidden');
            btnSave.classList.add('hidden');
            btnView.classList.add('hidden');
            btnEdit.classList.add('hidden');
            return;
        }
        viewer.classList.toggle('hidden', m !== 'view');
        btnSave.classList.toggle('hidden', m !== 'edit');
        // 查看态不显示「查看」；编辑态不显示「编辑」（编辑态显示「查看」可回到预览）
        btnView.classList.toggle('hidden', m !== 'edit' || !currentPath);
        btnEdit.classList.toggle('hidden', m !== 'view' || !currentPath || btnEdit.disabled);
    }

    function markCurrentResult() {
        document.querySelectorAll('#results a, #starredNotes a').forEach(function (link) {
            if (link.dataset.path === currentPath) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    function noteUrl(path, heading) {
        var url = new URL(window.location.href);
        url.searchParams.set('note', path);
        if (heading) url.searchParams.set('heading', heading);
        else url.searchParams.delete('heading');
        return url;
    }

    var downloadPending = false;

    async function readExportMedia(value, embedded) {
        if (/^data:(image|audio|video)[/]/i.test(value)) return value;
        var url;
        try { url = new URL(value, location.href); } catch (_) { return ''; }
        if (url.origin !== location.origin || url.pathname !== '/online/api/media') return '';
        if (!embedded.has(url.href)) {
            embedded.set(url.href, (async function () {
                try {
                    var response = await fetch(url.href);
                    if (!response.ok) return '';
                    var blob = await response.blob();
                    if (!/^(image|audio|video)[/]/i.test(blob.type)) return '';
                    return await new Promise(function (resolve, reject) {
                        var reader = new FileReader();
                        reader.onload = function () { resolve(reader.result); };
                        reader.onerror = function () { reject(reader.error); };
                        reader.readAsDataURL(blob);
                    });
                } catch (_) {
                    return '';
                }
            })());
        }
        return embedded.get(url.href);
    }

    async function downloadNoteHtml() {
        var title = noteTitle.textContent;
        var exported = document.implementation.createHTMLDocument(title);
        exported.documentElement.lang = document.documentElement.lang;
        var charset = exported.createElement('meta');
        charset.setAttribute('charset', 'utf-8');
        exported.head.prepend(charset);
        var viewport = exported.createElement('meta');
        viewport.name = 'viewport';
        viewport.content = 'width=device-width, initial-scale=1';
        var policy = exported.createElement('meta');
        policy.httpEquiv = 'Content-Security-Policy';
        policy.content = "default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
        exported.head.append(viewport, policy, document.head.querySelector('style').cloneNode(true));

        var article = exported.createElement('main');
        article.className = 'panel exported-note';
        var heading = noteTitle.cloneNode(true);
        var body = viewer.cloneNode(true);
        body.querySelectorAll('script, style, base, link, meta, iframe, object, embed, .online-frontmatter, pre.frontmatter, .frontmatter-container, .metadata-container, .online-copy, .touch-note-preview, [data-nc-online-fname]').forEach(function (node) {
            node.remove();
        });
        var embedded = new Map();
        var mediaJobs = [];
        var omittedMedia = false;
        body.querySelectorAll('*').forEach(function (node) {
            if (node.matches('input.task-list-item-checkbox')) node.disabled = true;
            if (node.matches('a.internal-link, a[data-nc-preview-path]')) {
                node.querySelectorAll('.note-preview-icon').forEach(function (icon) { icon.remove(); });
                node.replaceWith(...node.childNodes);
                return;
            }
            if (node.matches('img, video, audio, source')) {
                var source = node.getAttribute('src') || node.getAttribute('data-src');
                if (source) queueMedia(node, 'src', source);
                var poster = node.getAttribute('poster');
                if (poster) queueMedia(node, 'poster', poster);
            }
            Array.from(node.attributes).forEach(function (attr) {
                if (/^on/i.test(attr.name) || (attr.name.startsWith('data-') && attr.name !== 'data-language') ||
                    ['src', 'srcset', 'poster', 'background', 'ping', 'action', 'formaction', 'xlink:href'].includes(attr.name) ||
                    (attr.name === 'style' && /url\\s*\\(/i.test(attr.value))) node.removeAttribute(attr.name);
                if (attr.name !== 'href' || attr.value.startsWith('#')) return;
                try {
                    var external = new URL(attr.value);
                    if (/^https?:$/.test(external.protocol) && external.hostname !== location.hostname) return;
                } catch (_) {}
                node.removeAttribute('href');
            });
        });
        function queueMedia(node, attribute, value) {
            mediaJobs.push(readExportMedia(value, embedded).then(function (dataUrl) {
                if (dataUrl) node.setAttribute(attribute, dataUrl);
                else omittedMedia = true;
            }));
        }
        await Promise.all(mediaJobs);
        article.append(heading, body);
        exported.body.append(article);

        var blob = new Blob(['\uFEFF', '<!doctype html>', exported.documentElement.outerHTML], { type: 'text/html;charset=utf-8' });
        var downloadUrl = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = downloadUrl;
        link.download = title + '.html';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(downloadUrl); }, 1000);
        if (omittedMedia) setMsg('HTML 已下载，无法嵌入的媒体已省略。', '');
    }

    btnDownloadHtml.onclick = async function () {
        if (!currentPath || mode !== 'view' || btnDownloadHtml.disabled || downloadPending) return;
        downloadPending = true;
        btnDownloadHtml.setAttribute('aria-busy', 'true');
        try {
            await downloadNoteHtml();
        } catch (_) {
            setMsg('HTML 下载失败。', 'err');
        } finally {
            downloadPending = false;
            btnDownloadHtml.removeAttribute('aria-busy');
        }
    };

    var graphPoints = [];
    var graphScale = 1;
    var graphOffset = { x: 0, y: 0 };
    var graphDrag;

    function setGraphLink(link, path) {
        link.href = noteUrl(path).href;
        link.dataset.ncPreviewPath = path;
        link.title = path + ' · 按住 Ctrl 悬停预览笔记';
        link.onclick = function (event) {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            loadNote(path, true);
            noteTitle.focus({ preventScroll: true });
        };
    }

    function makeGraphNode(point) {
        var node = document.createElement(point.current ? 'span' : 'a');
        node.className = point.current ? 'graph-node graph-current' : 'graph-node';
        var dot = document.createElement('span');
        dot.className = 'graph-dot';
        dot.setAttribute('aria-hidden', 'true');
        var label = document.createElement('span');
        label.className = 'graph-node-label';
        label.textContent = point.basename;
        node.append(dot, label);
        var direction = point.inbound && point.outbound ? '双向链接' : point.inbound ? '入链' : '出链';
        node.title = point.path;
        if (point.current) {
            node.setAttribute('aria-current', 'page');
        } else {
            setGraphLink(node, point.path);
            node.setAttribute('aria-label', point.path + ' · ' + direction);
        }
        return node;
    }

    function positionGraphNodes(ctx, width, height, offsetX, offsetY) {
        var labels = [];
        graphPoints.forEach(function (point) {
            var x = offsetX + point.x * graphScale;
            var y = offsetY + point.y * graphScale;
            point.element.style.left = x + 'px';
            point.element.style.top = y + 'px';
            if (point.labelWidth === undefined) {
                ctx.font = (point.current ? '700 ' : '') + '13px system-ui';
                point.labelWidth = Math.min(128, Math.ceil(ctx.measureText(point.basename).width) + 8);
            }
            var left = x - point.labelWidth / 2 - 2;
            var right = x + point.labelWidth / 2 + 2;
            function available(top, bottom) {
                return left >= 0 && right <= width && top >= 0 && bottom <= height &&
                    !labels.some(function (box) {
                        return left < box.right && right > box.left && top < box.bottom && bottom > box.top;
                    });
            }
            var below = available(y + 7, y + 27);
            var above = !below && available(y - 27, y - 7);
            if (below || above) {
                labels.push({ left: left, right: right, top: below ? y + 7 : y - 27, bottom: below ? y + 27 : y - 7 });
            }
            point.element.classList.toggle('label-hidden', !below && !above);
            point.element.classList.toggle('label-above', above);
        });
    }

    function drawGraph() {
        if (!graphPoints.length || graphMap.classList.contains('hidden')) return;
        var width = graphMap.clientWidth;
        var height = graphMap.clientHeight;
        var ratio = window.devicePixelRatio || 1;
        var x = width / 2 + graphOffset.x;
        var y = height / 2 + graphOffset.y;
        var pixels = Math.round(width * ratio);
        var rows = Math.round(height * ratio);
        if (graphEdges.width !== pixels || graphEdges.height !== rows) {
            graphEdges.width = pixels;
            graphEdges.height = rows;
            graphEdges.style.width = width + 'px';
            graphEdges.style.height = height + 'px';
        }
        var ctx = graphEdges.getContext('2d');
        if (!ctx) return;
        positionGraphNodes(ctx, width, height, x, y);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pixels, rows);
        ctx.setTransform(graphScale * ratio, 0, 0, graphScale * ratio, x * ratio, y * ratio);
        ctx.lineWidth = 1 / graphScale;
        ctx.lineCap = 'round';
        function arrow(tipX, tipY, dx, dy) {
            var length = 6 / graphScale;
            var halfWidth = 3 / graphScale;
            ctx.moveTo(tipX - dx * length + dy * halfWidth, tipY - dy * length - dx * halfWidth);
            ctx.lineTo(tipX, tipY);
            ctx.lineTo(tipX - dx * length - dy * halfWidth, tipY - dy * length + dx * halfWidth);
        }
        function traceEdge(point) {
            if (point.current) {
                ctx.moveTo(1, -8);
                ctx.bezierCurveTo(-24, -27, 33, -33, 9, -3);
                arrow(9, -3, -0.62, 0.78);
                return;
            }
            var length = Math.hypot(point.x, point.y);
            var dx = point.x / length;
            var dy = point.y / length;
            var startX = dx * 9 / graphScale;
            var startY = dy * 9 / graphScale;
            var endX = point.x - dx * 7 / graphScale;
            var endY = point.y - dy * 7 / graphScale;
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            if (point.inbound) arrow(startX, startY, -dx, -dy);
            if (point.outbound) arrow(endX, endY, dx, dy);
        }
        var graphStyle = getComputedStyle(noteGraph);
        ['--graph-inbound', '--graph-outbound', '--graph-reciprocal'].forEach(function (color, index) {
            ctx.strokeStyle = graphStyle.getPropertyValue(color).trim();
            ctx.beginPath();
            graphPoints.forEach(function (point) {
                var direction = Number(!!point.inbound) + 2 * Number(!!point.outbound);
                if (direction === index + 1) traceEdge(point);
            });
            ctx.stroke();
        });
    }

    function resetGraphView() {
        hideGraphLinkPreview();
        var extent = { x: 0, y: 0 };
        graphPoints.forEach(function (point) {
            extent.x = Math.max(extent.x, Math.abs(point.x));
            extent.y = Math.max(extent.y, Math.abs(point.y));
        });
        graphScale = Math.max(0.28, Math.min(noteGraph.classList.contains('expanded') ? 1.5 : 1,
            (graphMap.clientWidth - 132) / Math.max(extent.x * 2, 1),
            (graphMap.clientHeight - 54) / Math.max(extent.y * 2, 1)));
        graphOffset = { x: 0, y: 0 };
        drawGraph();
    }

    function graphLinkGroup(title, notes) {
        var group = document.createDocumentFragment();
        var heading = document.createElement('h3');
        heading.textContent = title + ' · ' + notes.length;
        group.append(heading);
        if (!notes.length) return group;
        var list = document.createElement('ul');
        notes.forEach(function (note) {
            var item = document.createElement('li');
            var link = document.createElement('a');
            link.textContent = note.basename;
            setGraphLink(link, note.path);
            item.append(link);
            list.append(item);
        });
        group.append(list);
        return group;
    }

    function renderGraph(data) {
        var center = { ...data.note, current: true, x: 0, y: 0 };
        var byPath = new Map([[center.path, center]]);
        ['inbound', 'outbound'].forEach(function (direction) {
            data[direction].forEach(function (note) {
                if (!byPath.has(note.path)) byPath.set(note.path, { ...note });
                byPath.get(note.path)[direction] = true;
            });
        });
        graphPoints = Array.from(byPath.values());
        var index = 1;
        for (var ring = 1; index < graphPoints.length; ring++) {
            var count = Math.min(8 * ring, graphPoints.length - index);
            for (var slot = 0; slot < count; slot++, index++) {
                var angle = (slot / count) * Math.PI * 2 - Math.PI / 2;
                graphPoints[index].x = Math.cos(angle) * ring * 102;
                graphPoints[index].y = Math.sin(angle) * ring * 102;
            }
        }
        var nodes = document.createDocumentFragment();
        graphPoints.forEach(function (point) {
            point.element = makeGraphNode(point);
            nodes.append(point.element);
        });
        graphNodes.replaceChildren(nodes);
        graphMap.classList.remove('hidden');
        graphTools.classList.remove('hidden');
        graphLinkSummary.textContent = '链接列表 · ' + (graphPoints.length - 1 + Number(!!(center.inbound || center.outbound)));
        graphLinks.replaceChildren(graphLinkGroup('入链', data.inbound), graphLinkGroup('出链', data.outbound));
        graphLinkList.classList.remove('hidden');
        resetGraphView();
    }

    btnResetGraph.onclick = resetGraphView;
    btnExpandGraph.onclick = function () {
        var expanded = noteGraph.classList.toggle('expanded');
        btnExpandGraph.setAttribute('aria-expanded', String(expanded));
        btnExpandGraph.textContent = expanded ? '还原' : '放大';
        resetGraphView();
    };
    new ResizeObserver(drawGraph).observe(graphMap);
    graphMap.addEventListener('wheel', function (event) {
        event.preventDefault();
        hideGraphLinkPreview();
        var unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? graphMap.clientHeight : 1;
        var scale = Math.max(0.2, Math.min(3, graphScale * Math.exp(-event.deltaY * unit * 0.002)));
        var rect = graphMap.getBoundingClientRect();
        var x = event.clientX - rect.left - graphMap.clientWidth / 2;
        var y = event.clientY - rect.top - graphMap.clientHeight / 2;
        graphOffset.x = x - (x - graphOffset.x) * scale / graphScale;
        graphOffset.y = y - (y - graphOffset.y) * scale / graphScale;
        graphScale = scale;
        drawGraph();
    }, { passive: false });
    graphMap.addEventListener('pointerdown', function (event) {
        if (!event.isPrimary || event.button !== 0 || event.target.closest('a.graph-node')) return;
        hideGraphLinkPreview();
        graphDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        graphMap.setPointerCapture(event.pointerId);
        graphMap.classList.add('dragging');
    });
    graphMap.addEventListener('pointermove', function (event) {
        if (!graphDrag || graphDrag.id !== event.pointerId) return;
        graphOffset.x += event.clientX - graphDrag.x;
        graphOffset.y += event.clientY - graphDrag.y;
        graphDrag.x = event.clientX;
        graphDrag.y = event.clientY;
        drawGraph();
    });
    graphMap.addEventListener('lostpointercapture', function () {
        graphDrag = null;
        graphMap.classList.remove('dragging');
    });
    noteGraph.addEventListener('scroll', hideGraphLinkPreview);

    async function updateNoteGraph() {
        hideGraphLinkPreview();
        if (graphRequest) graphRequest.abort();
        graphStatus.textContent = '';
        graphPoints = [];
        graphNodes.replaceChildren();
        graphMap.classList.add('hidden');
        graphTools.classList.add('hidden');
        graphLinkList.classList.add('hidden');
        graphLinks.replaceChildren();
        if (!graphOpen || !currentPath || btnEdit.disabled) return;
        var request = new AbortController();
        graphRequest = request;
        graphStatus.textContent = '正在加载图谱…';
        try {
            var res = await fetch('/online/api/graph?path=' + encodeURIComponent(currentPath), { signal: request.signal });
            var data = await res.json();
            if (request.signal.aborted) return;
            if (!res.ok) throw new Error(data.error || res.statusText);
            renderGraph(data);
            graphStatus.textContent = '';
        } catch (error) {
            if (!request.signal.aborted) graphStatus.textContent = '图谱加载失败：' + error.message;
        }
    }

    function setGraphVisibility() {
        var available = mode === 'view' && !btnEdit.disabled;
        var visible = available && graphOpen;
        btnToggleGraph.classList.toggle('hidden', !available);
        btnToggleGraph.setAttribute('aria-expanded', String(visible));
        noteGraph.classList.toggle('hidden', !visible);
    }

    btnToggleGraph.onclick = function () {
        graphOpen = !graphOpen;
        setGraphVisibility();
        updateNoteGraph();
    };

    function decorateNoteLink(link) {
        var icon = document.createElement('span');
        icon.className = 'note-preview-icon';
        icon.setAttribute('aria-hidden', 'true');
        link.prepend(icon);
        var title = link.getAttribute('title');
        link.title = (title ? title + ' · ' : '') + '按住 Ctrl 悬停预览笔记';
        if (!viewer.contains(link)) return;
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'touch-note-preview';
        button.setAttribute('aria-label', '预览笔记：' + link.textContent.slice(1).trim());
        link.after(button);
        button.onclick = function () { showLinkPreview(link, button); };
    }

    var noteHistory;
    var lastNoteIndex;
    var readingPositions = new Map();
    var pendingReadingPosition = null;
    var currentHeading = '';

    history.scrollRestoration = 'manual';

    function readingKey() { return noteHistory.id + ':' + noteHistory.index; }

    function rememberReadingPosition() {
        if (currentPath && mode === 'view' && !pendingReadingPosition) {
            readingPositions.set(readingKey(), window.scrollY);
        }
    }

    function updateHistoryButtons() {
        btnBack.disabled = noteHistory.index <= 0;
        btnForward.disabled = noteHistory.index >= lastNoteIndex;
    }

    function initNoteHistory(hasEntryNote) {
        noteHistory = history.state && history.state.onlineNote;
        if (!noteHistory) {
            noteHistory = { id: Date.now() + '-' + Math.random(), index: hasEntryNote ? 0 : -1 };
            history.replaceState({ ...history.state, onlineNote: noteHistory }, '');
        }
        lastNoteIndex = noteHistory.index;
        try {
            var storedIndex = sessionStorage.getItem('online-note-history:' + noteHistory.id);
            if (storedIndex !== null) lastNoteIndex = Math.max(lastNoteIndex, Number(storedIndex));
        } catch (_) {
            // 浏览器限制 sessionStorage 时，当前页面仍可使用历史按钮。
        }
        updateHistoryButtons();
    }

    function pushNoteHistory(path, heading) {
        noteHistory = { id: noteHistory.id, index: noteHistory.index + 1 };
        Array.from(readingPositions.keys()).forEach(function (key) {
            if (key.startsWith(noteHistory.id + ':') && Number(key.split(':').pop()) >= noteHistory.index) {
                readingPositions.delete(key);
            }
        });
        history.pushState({ onlineNote: noteHistory }, '', noteUrl(path, heading));
        lastNoteIndex = noteHistory.index;
        try {
            sessionStorage.setItem('online-note-history:' + noteHistory.id, String(lastNoteIndex));
        } catch (_) {}
        updateHistoryButtons();
    }

    function confirmLeavingDraft() {
        return !isDraftDirty() || window.confirm('当前笔记有未保存的修改。保留草稿并继续浏览？');
    }

    btnBack.onclick = function () { if (!btnBack.disabled && confirmLeavingDraft()) history.back(); };
    btnForward.onclick = function () { if (!btnForward.disabled && confirmLeavingDraft()) history.forward(); };

    function renderNotePath(path) {
        currentLabel.replaceChildren();
        currentLabel.title = path;
        if (!path) return;
        var parts = path.split('/');
        var filename = parts.pop();
        var folderPath = '';
        function addFolder(name, target) {
            var button = document.createElement('button');
            button.type = 'button';
            button.textContent = name;
            button.title = target === '/' ? '浏览根目录' : '浏览 ' + target;
            button.onclick = function () { browseFolder(target); };
            var separator = document.createElement('span');
            separator.textContent = '/';
            separator.setAttribute('aria-hidden', 'true');
            currentLabel.append(button, separator);
        }
        addFolder('根目录', '/');
        parts.forEach(function (part) {
            folderPath = folderPath ? folderPath + '/' + part : part;
            addFolder(part, folderPath);
        });
        var note = document.createElement('span');
        note.textContent = filename;
        note.setAttribute('aria-current', 'page');
        currentLabel.append(note);
        currentLabel.scrollLeft = 0;
    }

    function appendFolderResult(name, path, icon) {
        var li = document.createElement('li');
        var button = document.createElement('button');
        button.type = 'button';
        var marker = document.createElement('span');
        marker.setAttribute('aria-hidden', 'true');
        marker.textContent = icon + ' ';
        button.append(marker, name);
        button.onclick = function () {
            resultStatus.focus({ preventScroll: true });
            browseFolder(path);
        };
        li.append(button);
        results.append(li);
    }

    function appendNoteResult(item, showFolder, list) {
        var li = document.createElement('li');
        var link = document.createElement('a');
        var title = document.createElement('strong');
        link.dataset.path = item.path;
        if (item.html) {
            link.href = '/online?filename=' + encodeURIComponent(item.path);
            link.target = '_blank';
            link.rel = 'noopener';
        } else {
            link.href = noteUrl(item.path).href;
            link.dataset.ncPreviewPath = item.path;
        }
        title.textContent = item.html ? item.path.split('/').pop() : item.basename;
        link.append(title);
        if (showFolder) {
            var folder = document.createElement('span');
            folder.className = 'path';
            folder.textContent = item.path.slice(0, item.path.lastIndexOf('/') + 1) || '根目录';
            link.append(folder);
        }
        if (!item.html) decorateNoteLink(link);
        link.addEventListener('click', function (event) {
            if (item.html || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (narrowScreen.matches) setFinderCollapsed(true);
            loadNote(item.path, true);
            noteTitle.focus({ preventScroll: true });
        });
        li.append(link);
        if (list === starredNotes) {
            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'starred-remove';
            remove.textContent = '★';
            remove.title = '取消星标';
            remove.setAttribute('aria-label', '取消星标：' + item.basename);
            remove.onclick = function () { setStarred(item.path, false); };
            li.append(remove);
        }
        (list || results).append(li);
    }

    var starredKey = 'note-chain-online:starred-notes';
    var starredPaths = readStarredPaths();

    function readStarredPaths() {
        try {
            var saved = JSON.parse(localStorage.getItem(starredKey) || '[]');
            if (Array.isArray(saved)) {
                return new Set(saved.filter(function (path) {
                    return typeof path === 'string' && path.toLowerCase().endsWith('.md');
                }));
            }
        } catch (_) {}
        return new Set();
    }

    function updateStarButton() {
        var active = starredPaths.has(currentPath);
        btnStar.classList.toggle('hidden', !currentPath || btnEdit.disabled);
        btnStar.setAttribute('aria-pressed', String(active));
        btnStar.textContent = active ? '★' : '☆';
        btnStar.title = active ? '取消星标' : '添加星标';
    }

    function updateStarredVisibility() {
        starredSection.classList.toggle('hidden', !starredPaths.size || !!q.value.trim());
    }

    function renderStarredNotes() {
        starredNotes.replaceChildren();
        starredPaths.forEach(function (path) {
            var basename = path.slice(path.lastIndexOf('/') + 1, -3);
            appendNoteResult({ path: path, basename: basename }, true, starredNotes);
        });
        updateStarredVisibility();
        markCurrentResult();
    }

    function setStarred(path, added) {
        if (added) starredPaths.add(path);
        else starredPaths.delete(path);
        try {
            localStorage.setItem(starredKey, JSON.stringify(Array.from(starredPaths)));
        } catch (_) {
            setMsg('无法保存星标，本次打开页面时仍可使用。', '');
        }
        updateStarButton();
        renderStarredNotes();
    }

    btnStar.onclick = function () {
        if (currentPath && !btnEdit.disabled) setStarred(currentPath, !starredPaths.has(currentPath));
    };

    window.addEventListener('storage', function (event) {
        if (event.key !== starredKey && event.key !== null) return;
        starredPaths = readStarredPaths();
        updateStarButton();
        renderStarredNotes();
    });

    async function loadFinder(url, renderResults) {
        clearTimeout(searchTimer);
        if (finderRequest) finderRequest.abort();
        var request = new AbortController();
        finderRequest = request;
        results.replaceChildren();
        if (hoveredLink && !hoveredLink.isConnected) setHoveredLink(null);
        resultStatus.textContent = '正在加载笔记…';
        try {
            var res = await fetch(url, { signal: request.signal });
            var data = await res.json();
            if (request.signal.aborted) return;
            if (!res.ok) throw new Error(data.error || res.statusText);
            renderResults(data);
            results.scrollTop = 0;
            markCurrentResult();
        } catch (e) {
            if (!request.signal.aborted) resultStatus.textContent = '加载笔记列表失败：' + e.message;
        }
    }

    var finderFolder = null;

    function search() {
        finderFolder = null;
        var term = q.value.trim();
        updateStarredVisibility();
        var query = term ? '?q=' + encodeURIComponent(term) : '?recent=1';
        return loadFinder('/online/api/search' + query, function (data) {
            var list = data.results || [];
            resultStatus.textContent = !list.length ? '没有匹配的笔记' :
                term ? '搜索结果 · ' + list.length + (list.length === 100 ? '（最多显示 100 篇）' : '') : '最近更新';
            list.forEach(function (item) { appendNoteResult(item, true); });
        });
    }

    function browseFolder(path, showFinder) {
        finderFolder = path;
        if (showFinder !== false) setFinderCollapsed(false);
        return loadFinder('/online/api/folder?path=' + encodeURIComponent(path), function (data) {
            var label = data.path === '/' ? '根目录' : data.path;
            var empty = !data.folders.length && !data.results.length;
            resultStatus.textContent = label + (empty ? ' · 没有子目录或笔记' : '');
            if (data.parent !== null) appendFolderResult('上一级', data.parent, '↑');
            data.folders.forEach(function (folder) { appendFolderResult(folder.name, folder.path, '▸'); });
            data.results.forEach(function (item) { appendNoteResult(item, false); });
        });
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

    function findFrontmatterBlock(root, markdown) {
        var lines = markdown.replace(/\\r\\n?/g, '\\n').split('\\n');
        if (lines[0].replace(/^\\uFEFF/, '').trimEnd() !== '---') return null;
        var end = lines.findIndex(function (line, index) { return index > 0 && line.trimEnd() === '---'; });
        if (end < 0) return null;

        var yaml = lines.slice(1, end).join('\\n');
        var pre = root.querySelector('pre.frontmatter, .frontmatter pre');
        var firstCode = root.querySelector('pre > code');
        if (!pre && firstCode?.matches('.language-yaml, .language-yml') &&
            firstCode.textContent.trimEnd() === yaml.trimEnd()) pre = firstCode.parentElement;
        if (!pre) {
            pre = document.createElement('pre');
            root.firstElementChild.prepend(pre);
        }
        if (!pre.querySelector(':scope > code')) {
            var code = document.createElement('code');
            code.textContent = yaml;
            pre.replaceChildren(code);
        }
        pre.removeAttribute('hidden');
        return pre;
    }

    function decoratePreviewBlocks(root, withCopy, markdown, frontmatterOpen) {
        var frontmatter = markdown === undefined ? null : findFrontmatterBlock(root, markdown);
        root.querySelectorAll('pre, blockquote').forEach(function (block) {
            var code = block.querySelector(':scope > code');
            if (block.tagName === 'PRE' && !code) return;
            block.querySelectorAll('button.copy-code-button, button.copy-blockquote-button, button.copy-quote-button').forEach(function (button) {
                if (button.closest('pre, blockquote') === block) button.remove();
            });
            var bar;
            if (code) {
                var isFrontmatter = block === frontmatter;
                var frame = document.createElement(isFrontmatter ? 'details' : 'div');
                frame.className = 'online-code-block';
                if (isFrontmatter) {
                    frame.classList.add('online-frontmatter');
                    frame.open = frontmatterOpen;
                }
                var language = [...code.classList, ...block.classList].find(function (name) {
                    return name.startsWith('language-');
                });
                if (isFrontmatter || language || withCopy) {
                    bar = document.createElement(isFrontmatter ? 'summary' : 'div');
                    bar.className = 'online-code-bar';
                    var label = isFrontmatter ? 'YAML 属性' : language ? language.slice(9) : '代码';
                    bar.dataset.language = label;
                    if (isFrontmatter) bar.setAttribute('aria-label', label);
                    block.setAttribute('aria-label', language ? label + ' 代码块' : '代码块');
                    frame.append(bar);
                }
                if (isFrontmatter) root.firstElementChild.prepend(frame);
                else block.replaceWith(frame);
                frame.append(block);
            }
            if (!withCopy) return;
            var button = document.createElement('button');
            button.type = 'button';
            button.className = 'online-copy';
            var label = code ? '复制代码' : '复制引用';
            button.title = label;
            button.setAttribute('aria-label', label);
            button.addEventListener('click', async function (event) {
                if (block === frontmatter) {
                    event.preventDefault();
                    event.stopPropagation();
                }
                try {
                    await copyPreviewText(code ? code.textContent : block.innerText.trim());
                    button.setAttribute('data-copied', '');
                    setMsg('已复制', 'ok');
                    setTimeout(function () { button.removeAttribute('data-copied'); }, 1500);
                } catch (_) {
                    setMsg('复制失败，请选中文本后手动复制', 'err');
                }
            });
            if (bar) {
                bar.append(button);
            } else {
                block.classList.add('online-copy-source');
                block.prepend(button);
            }
        });
    }

    var headingSelector = 'h1, h2, h3, h4, h5, h6';

    function scrollToNoteTarget(target) {
        var fold = target.closest('details:not([open])');
        while (fold) {
            fold.open = true;
            fold = fold.parentElement.closest('details:not([open])');
        }
        target.scrollIntoView({ block: 'start' });
    }

    function jumpToHeading(fragment) {
        var name = fragment;
        try { name = decodeURIComponent(name); } catch (_) {}
        var key = name.trim().toLowerCase();
        var target = Array.from(viewer.querySelectorAll(headingSelector + ', [id], [data-block-id]')).find(function (node) {
            return [node.id, node.getAttribute('data-heading'), node.getAttribute('data-block-id'),
                node.matches(headingSelector) ? node.textContent : null].some(function (value) {
                return value && value.trim().toLowerCase() === key;
            });
        });
        if (target) scrollToNoteTarget(target);
        else setMsg('找不到笔记中的位置：' + name, 'err');
    }

    function renderOutline() {
        var headings = Array.from(viewer.querySelectorAll(headingSelector));
        var firstLevel = Math.min(...headings.map(function (node) { return Number(node.tagName.slice(1)); }));
        outlineList.replaceChildren();
        headings.forEach(function (node) {
            var title = node.getAttribute('data-heading') || node.textContent.trim();
            if (!title) return;
            var item = document.createElement('li');
            var button = document.createElement('button');
            button.type = 'button';
            button.textContent = title;
            button.setAttribute('style', '--outline-depth:' + (Number(node.tagName.slice(1)) - firstLevel));
            button.onclick = function () { scrollToNoteTarget(node); };
            item.append(button);
            outlineList.append(item);
        });
        noteOutline.classList.toggle('hidden', !outlineList.childElementCount);
    }

    function applyViewerMarkdownHtml(html, frameIsDone) {
        if (!frameIsDone && isEditableFocusInsideViewer()) {
            return;
        }
        var st = isEditableFocusInsideViewer() ? captureViewerTextareaState() : null;
        var previousCallouts = Array.from(viewer.querySelectorAll('details.online-callout'));
        var frontmatterOpen = !!viewer.querySelector('details.online-frontmatter[open]');
        viewer.innerHTML = '<div class="markdown-rendered">' + html + '</div>';
        taskPreviewReady = frameIsDone;
        updateOnlineTaskControls();
        viewer.querySelectorAll('a[data-nc-preview-path]').forEach(decorateNoteLink);
        if (hoveredLink && !hoveredLink.isConnected && linkPreview.classList.contains('hidden')) setHoveredLink(null);
        decoratePreviewBlocks(viewer, true, editor.value, frontmatterOpen);
        viewer.querySelectorAll('details.online-callout').forEach(function (callout, index) {
            var previous = previousCallouts[index];
            if (previous && previous.firstElementChild?.textContent === callout.firstElementChild?.textContent) {
                callout.open = previous.open;
            }
        });
        if (frameIsDone) {
            btnDownloadHtml.disabled = false;
            renderOutline();
            if (pendingReadingPosition) {
                var position = pendingReadingPosition;
                pendingReadingPosition = null;
                if (position.scroll !== undefined) window.scrollTo(0, position.scroll);
                else if (position.heading) jumpToHeading(position.heading);
            }
        }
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

    async function renderPreviewOnce(path, markdown, onFrame, isCurrent, signal) {
        var res = await fetch('/online/api/render', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/x-ndjson' },
            body: JSON.stringify({ path: path, markdown: markdown }),
            signal: signal
        });
        if (!isCurrent()) {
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
            if (!isCurrent()) return;
            onFrame(data.html || '', true);
            return;
        }
        var reader = res.body.getReader();
        var dec = new TextDecoder();
        var buf = '';
        while (true) {
            var rd = await reader.read();
            if (!isCurrent()) {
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
                if (!isCurrent()) {
                    try { reader.cancel(); } catch (_) {}
                    return;
                }
                onFrame(frame.html || '', !!frame.done);
                if (frame.done) return;
            }
        }
    }

    async function renderPreview(path, markdown, gen) {
        taskPreviewReady = false;
        btnDownloadHtml.disabled = true;
        var maxAttempts = 3;
        var lastErr;
        for (var a = 0; a < maxAttempts; a++) {
            if (gen !== loadGeneration) return;
            try {
                if (a > 0) {
                    await new Promise(function (r) { setTimeout(r, 400 + a * 350); });
                    if (gen !== loadGeneration) return;
                }
                await renderPreviewOnce(path, markdown, applyViewerMarkdownHtml, function () {
                    return gen === loadGeneration;
                });
                return;
            } catch (e) {
                lastErr = e;
                if (gen !== loadGeneration) return;
                if (a + 1 >= maxAttempts || !isTransientNetworkError(e)) throw e;
            }
        }
        throw lastErr;
    }

    var baseNoteContent = '';
    var drafts = new Map();

    function isDraftDirty() {
        return !!currentPath && !btnEdit.disabled && editor.value !== baseNoteContent.replace(/\\r\\n?/g, '\\n');
    }

    function rememberDraft() {
        if (isDraftDirty()) drafts.set(currentPath, { text: editor.value, base: baseNoteContent });
        else if (currentPath && !btnEdit.disabled) drafts.delete(currentPath);
    }

    function updateDraftControls() {
        btnDiscard.classList.toggle('hidden', mode !== 'edit' || !isDraftDirty());
        if (mode !== 'edit') return;
        var text = editor.value;
        var lines = text ? text.split('\\n').length : 0;
        editorStatus.textContent = (isDraftDirty() ? '未保存' : '已保存') + ' · ' + lines + ' 行 · ' + text.length + ' 字符';
    }

    function editText(text, start, end, selectFrom, selectTo) {
        editor.focus({ preventScroll: true });
        editor.setSelectionRange(start, end);
        if (!document.execCommand('insertText', false, text)) {
            editor.setRangeText(text, start, end, 'end');
            rememberDraft();
            updateDraftControls();
        }
        editor.setSelectionRange(start + selectFrom, start + selectTo);
    }

    function attachmentInsertion(links, text, offset) {
        var prefix = offset && text.charAt(offset - 1) !== '\\n' ? '\\n' : '';
        var suffix = text.charAt(offset) === '\\n' ? '' : '\\n';
        return prefix + links.join('\\n') + suffix;
    }

    async function uploadEditorAttachments(files) {
        if (!files.length || !currentPath || mode !== 'edit' || attachmentUploadPath || btnSave.disabled) return;
        var path = currentPath;
        var original = editor.value;
        var originalBase = baseNoteContent;
        var caret = editor.selectionEnd;
        var links = [];
        var errors = [];
        attachmentUploadPath = path;
        btnEditorAttach.disabled = true;
        btnSave.disabled = true;
        try {
            for (var file of files) {
                if (currentPath === path) setMsg('正在上传附件：' + file.name);
                try {
                    var query = '?path=' + encodeURIComponent(path) + '&name=' + encodeURIComponent(file.name);
                    var response = await fetch('/online/api/attachment' + query, { method: 'POST', body: file });
                    var data = await response.json();
                    if (!response.ok || typeof data.markdown !== 'string') throw new Error(data.error || '上传失败');
                    links.push(data.markdown);
                } catch (error) {
                    errors.push(file.name + '：' + error.message);
                }
            }
            if (links.length) {
                if (currentPath === path && mode === 'edit') {
                    var offset = editor.value === original ? caret : editor.selectionEnd;
                    var insertion = attachmentInsertion(links, editor.value, offset);
                    editText(insertion, offset, offset, insertion.length, insertion.length);
                } else {
                    var draft = drafts.get(path) || { text: original, base: originalBase };
                    var offset = draft.text === original ? caret : draft.text.length;
                    var insertion = attachmentInsertion(links, draft.text, offset);
                    draft.text = draft.text.slice(0, offset) + insertion + draft.text.slice(offset);
                    drafts.set(path, draft);
                    if (currentPath === path && !btnEdit.disabled) editor.value = draft.text;
                }
            }
            setMsg([links.length ? '已上传 ' + links.length + ' 个附件，链接已插入笔记草稿。' : '', ...errors].filter(Boolean).join('\\n'), errors.length ? 'err' : 'ok');
        } finally {
            attachmentUploadPath = '';
            btnEditorAttach.disabled = false;
            btnSave.disabled = false;
        }
    }

    btnEditorAttach.onclick = function () { editorAttachmentInput.click(); };
    editorAttachmentInput.onchange = function () {
        var files = Array.from(editorAttachmentInput.files || []);
        editorAttachmentInput.value = '';
        uploadEditorAttachments(files);
    };
    editor.addEventListener('paste', function (event) {
        var files = Array.from(event.clipboardData?.files || []);
        if (!files.length) return;
        event.preventDefault();
        uploadEditorAttachments(files);
    });
    editor.addEventListener('dragover', function (event) {
        if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    });
    editor.addEventListener('drop', function (event) {
        var files = Array.from(event.dataTransfer?.files || []);
        if (!files.length) return;
        event.preventDefault();
        uploadEditorAttachments(files);
    });

    function isEditorFindOpen() {
        return !editorFindPanel.classList.contains('hidden');
    }

    function setEditorFindOpen(open, focusEditor) {
        editorFindPanel.classList.toggle('hidden', !open);
        btnEditorFind.setAttribute('aria-expanded', String(open));
        if (open) {
            updateEditorMatches();
            editorFind.focus({ preventScroll: true });
            editorFind.select();
        } else if (mode === 'edit' && focusEditor !== false) {
            editor.focus({ preventScroll: true });
        }
    }

    function editorMatches() {
        var term = editorFind.value;
        var positions = [];
        if (term) {
            for (var index = editor.value.indexOf(term); index >= 0; index = editor.value.indexOf(term, index + term.length)) {
                positions.push(index);
            }
        }
        return positions;
    }

    function selectedEditorMatch(positions) {
        return editor.selectionEnd - editor.selectionStart === editorFind.value.length
            ? positions.indexOf(editor.selectionStart) : -1;
    }

    function updateEditorMatches(message) {
        if (!isEditorFindOpen()) return;
        var positions = editorMatches();
        var active = selectedEditorMatch(positions);
        [btnEditorFindPrev, btnEditorFindNext, btnEditorReplace, btnEditorReplaceAll].forEach(function (button) {
            button.disabled = !positions.length;
        });
        var count = positions.length
            ? (active >= 0 ? (active + 1) + ' / ' : '') + positions.length + ' 处匹配'
            : editorFind.value ? '没有匹配' : '';
        editorFindStatus.textContent = [message, count].filter(Boolean).join(' · ');
    }

    function revealEditorMatch(start) {
        editor.focus({ preventScroll: true });
        editor.setSelectionRange(start, start + editorFind.value.length);
        var measure = document.createElement('div');
        measure.className = 'editor-search-measure';
        measure.setAttribute('aria-hidden', 'true');
        measure.setAttribute('style', 'width:' + editor.clientWidth + 'px');
        var marker = document.createElement('span');
        marker.textContent = editor.value.charAt(start);
        var lineEnd = editor.value.indexOf('\\n', start);
        measure.append(editor.value.slice(0, start), marker, editor.value.slice(start + 1, lineEnd < 0 ? undefined : lineEnd));
        document.body.append(measure);
        var top = marker.offsetTop;
        var height = marker.offsetHeight;
        measure.remove();
        if (top < editor.scrollTop || top + height > editor.scrollTop + editor.clientHeight) {
            editor.scrollTop = Math.max(0, top - editor.clientHeight / 3);
        }
    }

    function findInEditor(direction, afterReplace) {
        var positions = editorMatches();
        if (!positions.length) return;
        var active = afterReplace ? -1 : selectedEditorMatch(positions);
        var index = active + direction;
        if (active < 0) {
            index = positions.findIndex(function (start) {
                return start >= (direction > 0 ? editor.selectionEnd : editor.selectionStart);
            });
            if (direction < 0) index = index < 0 ? positions.length - 1 : index - 1;
        }
        if (direction > 0 && (index < 0 || index >= positions.length)) index = 0;
        if (direction < 0 && index < 0) index = positions.length - 1;
        revealEditorMatch(positions[index]);
        updateEditorMatches();
    }

    btnEditorFind.onclick = function () { setEditorFindOpen(!isEditorFindOpen()); };
    document.getElementById('btnCloseEditorFind').onclick = function () { setEditorFindOpen(false); };
    btnEditorFindPrev.onclick = function () { findInEditor(-1); };
    btnEditorFindNext.onclick = function () { findInEditor(1); };
    editorFind.addEventListener('input', function () { updateEditorMatches(); });
    editorFindPanel.addEventListener('keydown', function (event) {
        if (event.isComposing) return;
        if (event.key === 'Escape') setEditorFindOpen(false);
        if (event.key === 'Enter' && event.target === editorFind) {
            event.preventDefault();
            findInEditor(event.shiftKey ? -1 : 1);
        }
    });

    btnEditorReplace.onclick = function () {
        var positions = editorMatches();
        if (!positions.length) return;
        var active = selectedEditorMatch(positions);
        var start = active >= 0 ? positions[active] :
            (positions.find(function (index) { return index >= editor.selectionEnd; }) ?? positions[0]);
        var replacement = editorReplace.value;
        if (replacement !== editorFind.value) {
            editText(replacement, start, start + editorFind.value.length, replacement.length, replacement.length);
        } else {
            editor.setSelectionRange(start + replacement.length, start + replacement.length);
        }
        findInEditor(1, true);
        updateEditorMatches('已替换 1 处');
    };

    btnEditorReplaceAll.onclick = function () {
        var positions = editorMatches();
        if (!positions.length) return;
        var term = editorFind.value;
        var replacement = editorReplace.value;
        if (term !== replacement) {
            var changed = editor.value.split(term).join(replacement);
            var cursor = Math.min(editor.selectionStart, changed.length);
            editText(changed, 0, editor.value.length, cursor, cursor);
        }
        updateEditorMatches('已替换 ' + positions.length + ' 处');
    };

    window.addEventListener('keydown', function (event) {
        if (mode !== 'edit' || createNoteDialog.open || event.defaultPrevented || event.isComposing) return;
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
            event.preventDefault();
            setEditorFindOpen(true);
        } else if (event.key === 'F3' && isEditorFindOpen()) {
            event.preventDefault();
            findInEditor(event.shiftKey ? -1 : 1);
        }
    });

    function applyMarkdownFormat(format) {
        var start = editor.selectionStart;
        var end = editor.selectionEnd;
        var selected = editor.value.slice(start, end);
        var lines = { heading: '## ', list: '- ', quote: '> ' };
        if (lines[format]) {
            var lineStart = start ? editor.value.lastIndexOf('\\n', start - 1) + 1 : 0;
            var length = Math.max(start, end);
            var lineEnd = editor.value.indexOf('\\n', length);
            if (lineEnd < 0) lineEnd = editor.value.length;
            if (end > start && editor.value.charAt(end - 1) === '\\n') lineEnd = end - 1;
            var original = editor.value.slice(lineStart, lineEnd);
            var changed = original.split('\\n').map(function (line) { return lines[format] + line; }).join('\\n');
            var cursor = start - lineStart + lines[format].length;
            editText(changed, lineStart, lineEnd, cursor, start === end ? cursor : changed.length);
            return;
        }
        var marks = format === 'bold' ? ['**', '**'] :
            format === 'link' ? ['[[', ']]'] : ['\`\`\`\\n', '\\n\`\`\`'];
        editText(marks[0] + selected + marks[1], start, end, marks[0].length, marks[0].length + selected.length);
    }

    editorWorkspace.querySelectorAll('button[data-markdown]').forEach(function (button) {
        button.addEventListener('pointerdown', function (event) {
            if (event.pointerType === 'mouse') event.preventDefault();
        });
        button.onclick = function () { applyMarkdownFormat(button.dataset.markdown); };
    });

    editor.addEventListener('keydown', function (event) {
        if (event.isComposing) return;
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
            var key = event.key.toLowerCase();
            if (key === 's' || key === 'b') {
                event.preventDefault();
                if (key === 's') btnSave.click();
                else applyMarkdownFormat('bold');
            }
        } else if (event.key === 'Tab' && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            var start = editor.selectionStart;
            var end = editor.selectionEnd;
            var selected = editor.value.slice(start, end);
            if (selected.trimEnd().includes('\\n')) {
                var lineStart = editor.value.lastIndexOf('\\n', start - 1) + 1;
                var text = editor.value.slice(lineStart, end).replace(/^.+/gm, '    $&');
                editText(text, lineStart, end, 0, text.length);
            } else {
                editText('    ' + selected, start, end, 4, 4 + selected.length);
            }
        } else if (event.key === 'Escape') {
            if (isEditorFindOpen()) setEditorFindOpen(false);
            else btnSave.focus({ preventScroll: true });
        }
    });

    editor.addEventListener('input', function () {
        rememberDraft();
        updateDraftControls();
        updateEditorMatches();
    });
    window.addEventListener('beforeunload', function (event) {
        if (!isDraftDirty() && !drafts.size) return;
        event.preventDefault();
        event.returnValue = '';
    });

    async function loadNote(path, pushHistory, heading, restoreScroll, editOnOpen) {
        heading = heading || '';
        if (pushHistory && currentPath === path && currentHeading === heading) return;
        if (pushHistory && !editOnOpen && !confirmLeavingDraft()) return;
        rememberDraft();
        setHoveredLink(null);
        if (pushHistory) {
            rememberReadingPosition();
            pushNoteHistory(path, heading);
        }
        currentHeading = heading;
        pendingReadingPosition = restoreScroll !== undefined || heading ? { scroll: restoreScroll, heading: heading } : null;
        window.scrollTo(0, 0);
        loadGeneration++;
        var gen = loadGeneration;
        setMsg('');
        currentPath = path;
        setEditorFindOpen(false, false);
        btnDownloadHtml.disabled = true;
        noteOutline.open = false;
        noteOutline.classList.add('hidden');
        outlineList.replaceChildren();
        renderNotePath(path);
        noteTitle.textContent = path.split('/').pop().replace(/\\.md$/i, '');
        btnEdit.disabled = true;
        markCurrentResult();
        setMode('view');
        updateNoteGraph();
        viewer.innerHTML = '<p class="online-loading">加载…</p>';
        viewer.classList.remove('hidden');
        try {
            var res = await fetch('/online/api/note?path=' + encodeURIComponent(path));
            var data = await res.json();
            if (gen !== loadGeneration) return;
            if (!res.ok) throw new Error(data.error || res.statusText);
            var draft = drafts.get(path);
            baseNoteContent = draft ? draft.base : data.content || '';
            editor.value = draft ? draft.text : baseNoteContent;
            btnEdit.disabled = false;
            if (editOnOpen) {
                setMode('edit');
                editor.focus({ preventScroll: true });
                return;
            }
            setMode('view');
            if (draft) setMsg('已恢复未保存的草稿，可在编辑中继续修改或保存。');
            updateNoteGraph();
        } catch (e) {
            if (gen !== loadGeneration) return;
            viewer.innerHTML = '';
            setMsg('读取失败：' + e.message, 'err');
            currentPath = '';
            pendingReadingPosition = null;
            renderNotePath('');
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
        updateStarredVisibility();
        clearTimeout(searchTimer);
        if (finderRequest) finderRequest.abort();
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
        if (!currentPath || taskSavePending) return;
        setMode('edit');
        editor.focus({ preventScroll: true });
    };

    function updateOnlineTaskControls() {
        var dirty = isDraftDirty();
        var ready = taskPreviewReady && mode === 'view' && !taskSavePending && !dirty;
        viewer.querySelectorAll('input.task-list-item-checkbox').forEach(function (checkbox) {
            var mapped = checkbox.hasAttribute('data-nc-task-line');
            checkbox.disabled = !ready || !mapped;
            if (mapped) checkbox.title = dirty ? '保存笔记后即可勾选任务' : '勾选后保存到原笔记';
        });
    }

    viewer.addEventListener('change', async function (event) {
        var checkbox = event.target;
        if (!checkbox.matches('input.task-list-item-checkbox[data-nc-task-line]') ||
            checkbox.disabled || !currentPath || mode !== 'view' || taskSavePending || isDraftDirty()) return;

        var path = currentPath;
        var line = checkbox.dataset.ncTaskLine;
        var checked = checkbox.checked;
        var previous = checkbox.defaultChecked;
        var baseContent = baseNoteContent;
        taskSavePending = true;
        updateOnlineTaskControls();
        try {
            var res = await fetch('/online/api/note/task', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: path, line: Number(line), checked: checked, baseContent: baseContent })
            });
            var data = await res.json();
            if (!res.ok || typeof data.content !== 'string') throw new Error(data.error || '任务保存失败');
            if (currentPath !== path || baseNoteContent !== baseContent || isDraftDirty()) return;
            baseNoteContent = data.content;
            editor.value = data.content;
            var current = viewer.querySelector('input.task-list-item-checkbox[data-nc-task-line="' + line + '"]');
            if (current) {
                current.defaultChecked = checked;
                current.checked = checked;
                var item = current.closest('li.task-list-item');
                if (item) {
                    item.classList.toggle('is-checked', checked);
                    item.setAttribute('data-task', checked ? 'x' : '');
                }
            }
        } catch (error) {
            checkbox.checked = previous;
            if (currentPath === path) setMsg(error.message, 'err');
        } finally {
            taskSavePending = false;
            updateOnlineTaskControls();
        }
    });

    document.getElementById('btnCreateNote').onclick = function () {
        var slash = currentPath.lastIndexOf('/');
        createNoteForm.reset();
        createNoteFolder.value = finderFolder || (slash >= 0 ? currentPath.slice(0, slash) : '/');
        createNoteStatus.textContent = '';
        createNoteDialog.showModal();
    };
    btnCancelCreate.onclick = function () { createNoteDialog.close(); };
    createNoteDialog.addEventListener('cancel', function (event) {
        if (btnConfirmCreate.disabled) event.preventDefault();
    });
    createNoteForm.onsubmit = async function (event) {
        event.preventDefault();
        if (btnConfirmCreate.disabled || !confirmLeavingDraft()) return;
        var name = createNoteName.value.trim();
        if (!name) {
            createNoteStatus.textContent = '请输入笔记名称。';
            createNoteName.focus();
            return;
        }
        var folder = createNoteFolder.value.trim();
        btnConfirmCreate.disabled = true;
        btnCancelCreate.disabled = true;
        createNoteStatus.textContent = '';
        try {
            var res = await fetch('/online/api/note/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name, folder: folder })
            });
            var data = await res.json();
            if (!res.ok || !data.path) throw new Error(data.error || '新建笔记失败');
            createNoteDialog.close();
            if (narrowScreen.matches) setFinderCollapsed(true);
            if (finderFolder !== null) browseFolder(finderFolder, false);
            else search();
            await loadNote(data.path, true, '', undefined, true);
        } catch (error) {
            createNoteStatus.textContent = error.message;
        } finally {
            btnConfirmCreate.disabled = false;
            btnCancelCreate.disabled = false;
        }
    };

    btnDiscard.onclick = function () {
        if (!isDraftDirty() || !window.confirm('放弃未保存的修改，并重新读取笔记？')) return;
        drafts.delete(currentPath);
        editor.value = baseNoteContent;
        loadNote(currentPath, false, currentHeading);
    };

    btnSave.onclick = async function () {
        if (!currentPath || btnSave.disabled) return;
        setMsg('');
        var savedPath = currentPath;
        var savedText = editor.value;
        var savedBase = baseNoteContent;
        var saveGeneration = loadGeneration;
        btnSave.disabled = true;
        try {
            var res = await fetch('/online/api/note', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ path: savedPath, content: savedText, baseContent: savedBase })
            });
            var data = await res.json().catch(function () { return {}; });
            if (!res.ok) throw new Error(data.error || res.statusText);
            var draft = drafts.get(savedPath);
            if (draft && draft.base === savedBase) {
                if (draft.text === savedText) drafts.delete(savedPath);
                else draft.base = savedText;
            }
            if (savedPath !== currentPath || baseNoteContent !== savedBase || btnEdit.disabled) return;
            baseNoteContent = savedText;
            rememberDraft();
            updateDraftControls();
            if (isDraftDirty() || saveGeneration !== loadGeneration) {
                setMsg(isDraftDirty() ? '已保存先前的版本，后续修改仍待保存。' : '已保存', 'ok');
                return;
            }
            setMsg('已保存', 'ok');
            setMode('view');
            updateNoteGraph();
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

    var hoveredLink = null;
    var previewAnchor = null;
    var ctrlHeld = false;
    var hoverTimer;
    var hoverRequest;

    function setPreviewCtrlHeld(pressed) {
        ctrlHeld = pressed;
        linkPreview.classList.toggle('preview-following', pressed);
    }

    function hideLinkPreview() {
        clearTimeout(hoverTimer);
        if (hoverRequest) hoverRequest.abort();
        hoverRequest = null;
        previewAnchor = null;
        linkPreview.classList.add('hidden');
        linkPreviewBody.replaceChildren();
    }

    function hideGraphLinkPreview() {
        if (previewAnchor && noteGraph.contains(previewAnchor)) {
            hideLinkPreview();
        }
        if (hoveredLink && noteGraph.contains(hoveredLink)) {
            setHoveredLink(null);
        }
    }

    function placeLinkPreview(link) {
        if (!link.isConnected) return;
        var rect = link.getBoundingClientRect();
        var left = Math.max(8, Math.min(rect.left, window.innerWidth - linkPreview.offsetWidth - 8));
        var top = rect.bottom + 5;
        var graphLeft = rect.left - linkPreview.offsetWidth - 8;
        if (noteGraph.contains(link) && graphLeft >= 8) {
            left = graphLeft;
            top = Math.max(8, Math.min(rect.top, window.innerHeight - linkPreview.offsetHeight - 8));
        } else if (top + linkPreview.offsetHeight > window.innerHeight - 8) {
            top = Math.max(8, rect.top - linkPreview.offsetHeight - 5);
        }
        linkPreview.setAttribute('style', '--preview-x:' + left + 'px;--preview-y:' + top + 'px');
    }

    async function showLinkPreview(link, trigger) {
        if (!link.isConnected) return;
        if (previewAnchor?.dataset.ncPreviewPath === link.dataset.ncPreviewPath) return;
        hideLinkPreview();
        previewAnchor = link;
        var request = new AbortController();
        hoverRequest = request;
        var signal = request.signal;
        var path = link.dataset.ncPreviewPath;
        linkPreviewTitle.textContent = path.split('/').pop().replace(/\\.md$/i, '');
        linkPreviewBody.textContent = '正在加载笔记…';
        linkPreview.classList.remove('hidden');
        linkPreview.scrollTop = 0;
        placeLinkPreview(trigger || link);
        try {
            var note = await fetch('/online/api/note?path=' + encodeURIComponent(path), { signal: signal });
            if (!note.ok) throw new Error('无法读取笔记');
            var data = await note.json();
            if (signal.aborted) return;
            await renderPreviewOnce(path, data.content || '', function (html) {
                var content = document.createElement('div');
                content.className = 'markdown-rendered';
                content.inert = true;
                var parsed = new DOMParser().parseFromString(html, 'text/html');
                content.append(...parsed.body.childNodes);
                decoratePreviewBlocks(content, false);
                linkPreviewBody.replaceChildren(content);
                placeLinkPreview(trigger || link);
            }, function () { return !signal.aborted; }, signal);
        } catch (error) {
            if (signal.aborted) return;
            linkPreviewBody.textContent = error.message || '无法预览笔记';
            placeLinkPreview(trigger || link);
        }
    }

    function setHoveredLink(link) {
        hoveredLink = link;
        clearTimeout(hoverTimer);
        if (link && ctrlHeld) hoverTimer = setTimeout(function () { showLinkPreview(link); }, 200);
    }

    document.addEventListener('pointerover', function (event) {
        if (event.pointerType !== 'mouse') return;
        var wasHeld = ctrlHeld;
        setPreviewCtrlHeld(event.ctrlKey);
        var link = event.target.closest('#viewer a[data-nc-preview-path], #results a[data-nc-preview-path], #starredNotes a[data-nc-preview-path], #noteGraph a[data-nc-preview-path]');
        if (link !== hoveredLink || wasHeld !== ctrlHeld) setHoveredLink(link);
    });

    document.addEventListener('pointerout', function (event) {
        if (event.pointerType !== 'mouse' || !hoveredLink) return;
        if (hoveredLink.contains(event.target) && !hoveredLink.contains(event.relatedTarget)) {
            setHoveredLink(null);
        }
    });

    document.addEventListener('click', function (event) {
        if (linkPreview.classList.contains('hidden') || linkPreview.contains(event.target)) return;
        hideLinkPreview();
        setHoveredLink(null);
    }, true);

    window.addEventListener('keydown', function (event) {
        if (event.key === 'Control' && !ctrlHeld) {
            setPreviewCtrlHeld(true);
            setHoveredLink(hoveredLink);
        }
    });
    window.addEventListener('keyup', function (event) {
        if (event.key !== 'Control') return;
        setPreviewCtrlHeld(false);
        clearTimeout(hoverTimer);
    });
    window.addEventListener('blur', function () {
        setPreviewCtrlHeld(false);
        setHoveredLink(null);
    });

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
        var href = a.getAttribute('data-href') || a.getAttribute('href') || '';
        if (!href) return;
        if (a.dataset.ncPreviewPath) {
            var separator = href.indexOf('#');
            loadNote(a.dataset.ncPreviewPath, true, separator < 0 ? '' : href.slice(separator + 1));
            return;
        }
        var from = currentPath;
        var generation = loadGeneration;
        fetch('/online/api/resolve-link?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(href))
            .then(async function (res) {
                var data = await res.json();
                if (!res.ok || !data.path) throw new Error(data.error || '找不到链接的笔记');
                if (generation === loadGeneration) loadNote(data.path, true, data.heading);
            })
            .catch(function (err) {
                if (generation === loadGeneration) setMsg(err.message, 'err');
            });
    });

    async function goHomeNote(pushHistory, restoreScroll) {
        if (!homeEntryQuery) return;
        var generation = loadGeneration;
        try {
            if (!homeEntryPath) {
                var res = await fetch('/online/api/resolve-note?name=' + encodeURIComponent(homeEntryQuery));
                var data = await res.json();
                if (!res.ok || !data.path) throw new Error(data.error || '找不到入口笔记');
                homeEntryPath = data.path;
            }
            if (generation === loadGeneration) loadNote(homeEntryPath, pushHistory, '', restoreScroll);
        } catch (err) {
            if (generation === loadGeneration) setMsg(err.message, 'err');
        }
    }

    btnHome.onclick = function () { goHomeNote(true); };

    async function openRandomNote() {
        var generation = loadGeneration;
        try {
            var res = await fetch('/online/api/random-note');
            if (!res.ok) throw new Error('无法读取随机笔记');
            var data = await res.json();
            if (!data.path || generation !== loadGeneration || currentPath) return;
            history.replaceState({ ...history.state, onlineNote: undefined }, '', noteUrl(data.path));
            initNoteHistory(true);
            if (narrowScreen.matches && !q.value.trim()) setFinderCollapsed(true);
            await loadNote(data.path);
        } catch (error) {
            if (generation === loadGeneration) setMsg(error.message, 'err');
        }
    }

    var bootParams = new URLSearchParams(window.location.search);
    var bootFilename = bootParams.get('filename');
    homeEntryQuery = (bootFilename || bootParams.get('path') || '').trim();
    btnHome.classList.toggle('hidden', !homeEntryQuery);
    var selectedNote = bootParams.get('note');
    initNoteHistory(!!(selectedNote || homeEntryQuery));
    setFinderCollapsed(!!(bootFilename?.trim() || (narrowScreen.matches && (selectedNote || homeEntryQuery))));
    q.value = bootParams.get('query') || '';
    if (selectedNote) loadNote(selectedNote, false, bootParams.get('heading'));
    else if (homeEntryQuery) goHomeNote(false);
    else openRandomNote();
    renderStarredNotes();
    search();

    window.addEventListener('popstate', function () {
        rememberReadingPosition();
        rememberDraft();
        var params = new URLSearchParams(location.search);
        var path = params.get('note');
        var entry = history.state && history.state.onlineNote;
        if (entry && entry.id === noteHistory.id) {
            noteHistory = entry;
            updateHistoryButtons();
        } else {
            initNoteHistory(!!(path || homeEntryQuery));
        }
        var scroll = readingPositions.get(readingKey());
        if (path) loadNote(path, false, params.get('heading'), scroll);
        else if (homeEntryQuery) goHomeNote(false, scroll);
        else {
            loadGeneration++;
            pendingReadingPosition = null;
            currentPath = '';
            noteOutline.classList.add('hidden');
            renderNotePath('');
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
