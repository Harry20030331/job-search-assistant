/**
 * CareerOS theme. Every legacy <style> block is moved into `@layer legacy`,
 * and this stylesheet stays unlayered, so it wins the cascade without !important.
 * Palette: warm neutrals, one orange accent for brand and selection, semantic stage colors.
 */
export const theme = `
:root,body{--font:Inter,Arial,sans-serif;--ink:#16181d;--muted:#6b7280;--subtle:#9aa1ab;--line:#e9e7e3;--line-soft:#f1efec;--paper:#fbfaf8;--panel:#fff;--hover:#f4f2ef;--accent:#ea6a1f;--accent-strong:#d4560c;--accent-soft:#fff1e7;--rail:208px}
html{background:var(--paper)}
body{background:var(--paper);color:var(--ink);font:400 14px/1.6 var(--font)}
:is(a,button,input,textarea,select,summary):focus-visible{outline:2px solid var(--accent);outline-offset:3px}
input[type=checkbox],input[type=radio]{accent-color:var(--accent)}

/* Sidebar */
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top){width:var(--rail);padding:22px 12px;background:var(--panel);border-right:1px solid var(--line)}
body:not(.welcome-shell)>header>.workspace-brand{padding:0 10px 28px;color:var(--ink);font:600 15px/1.4 var(--font);letter-spacing:-.02em}
.workspace-brand .brand-mark svg{width:22px;height:22px}
.workspace-brand .brand-mark svg path{fill:var(--accent)}
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top) nav{gap:2px}
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top) nav a{min-height:36px;padding:8px 10px;gap:10px;border:0;border-radius:7px;background:transparent;box-shadow:none;color:var(--muted);font:500 13.5px/1.3 var(--font)}
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top) nav a svg{width:17px;height:17px}
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top) nav a:hover{background:var(--hover);color:var(--ink)}
body:not(.welcome-shell)>:is(.workspace-top,.status-top,.review-top) nav a[aria-current=page]{background:var(--accent-soft);color:var(--accent-strong);font-weight:600;box-shadow:none;border:0}
body>header>.workspace-return{left:12px;padding:8px 10px;background:transparent;color:var(--muted);font:500 13px/1.4 var(--font)}
body>header>.workspace-return:hover{background:var(--hover);color:var(--ink)}

/* Page titles */
:is(.status-head h1,body>main>h1,.hero h1,.page-heading h1,.review-complete h1,.intake-shell h1){margin:0;color:var(--ink);font:600 26px/1.25 var(--font);letter-spacing:-.02em}
body>main,body .status-page{padding-top:36px}
.page-heading{display:flex;align-items:center;justify-content:space-between;max-width:940px;margin-bottom:24px}
.status-head{margin:0 0 6px}
.status-intro{display:flex;align-items:center;gap:12px}
.status-overview{display:none}
.demo-badge{padding:5px 9px;border-radius:999px;background:var(--accent-soft);color:var(--accent-strong);font:500 11.5px/1 var(--font)}

/* Job updates: a quiet status line instead of a banner */
.search-refresh{justify-content:flex-start;gap:12px;margin:0 0 20px;padding:0;background:transparent;border:0;box-shadow:none}
.search-refresh-copy{display:flex;gap:8px;align-items:baseline}
.search-refresh :is(p,#search-last-updated,#search-refresh-message){margin:0;color:var(--muted);font:400 13px/1.5 var(--font)}
.search-refresh #search-last-updated::before{content:"";display:inline-block;width:6px;height:6px;margin-right:8px;border-radius:50%;background:var(--accent);vertical-align:1px}
.search-refresh button{min-height:28px;padding:3px 10px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink);font:500 12px/1.4 var(--font);align-self:center}
.search-refresh button:disabled{color:var(--subtle);background:var(--panel)}

/* Pipeline */
.status-list{overflow:hidden;border:1px solid var(--line);border-radius:10px;background:var(--panel);box-shadow:0 1px 2px #0000000a}
.pipeline-heading{display:none}
.lifecycle-guide{margin:0;padding:0 16px;border-bottom:1px solid var(--line)}
.lifecycle-stages{gap:20px;padding:0;background:transparent}
.status-filter{position:relative;display:inline-flex;align-items:center;gap:7px;min-height:46px;padding:0 2px;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--muted);font:500 13px/1 var(--font)}
.status-filter:hover{background:transparent;color:var(--ink)}
.status-filter[aria-pressed=true]{background:transparent;color:var(--ink);font-weight:600;box-shadow:none}
.status-filter[aria-pressed=true]::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--accent)}
.tab-count{display:inline-grid;place-items:center;min-width:20px;height:18px;padding:0 6px;border-radius:9px;background:#f1efec;color:var(--muted);font:500 11px/1 var(--font)}
.status-filter[aria-pressed=true] .tab-count{background:var(--accent);color:#fff}
.status-table th{padding:10px 14px;border-bottom:1px solid var(--line);background:var(--panel);color:var(--subtle);font:500 12px/1.4 var(--font);letter-spacing:0;text-transform:none}
.status-row td{padding:13px 14px;border-bottom:1px solid var(--line-soft);vertical-align:middle}
.status-row:last-child td{border-bottom:0}
.status-row:hover{background:#fcfbfa}
.status-row:has(input:checked){background:var(--accent-soft)}
.company-cell{display:flex;align-items:center;gap:12px}
.company-avatar{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:8px;color:#fff;font:600 14px/1 var(--font)}
.company-avatar[data-tone="0"]{background:#6366f1}.company-avatar[data-tone="1"]{background:#0ea5e9}.company-avatar[data-tone="2"]{background:#f59e0b}
.company-avatar[data-tone="3"]{background:#10b981}.company-avatar[data-tone="4"]{background:#ec4899}.company-avatar[data-tone="5"]{background:#8b5cf6}
.company-line{color:var(--ink);font:600 14px/1.4 var(--font)}
.row-location{margin-top:2px;color:var(--muted);font:400 12.5px/1.4 var(--font)}
.role{color:var(--ink);font:400 14px/1.45 var(--font);text-decoration:none}
.role:hover{color:var(--accent-strong);text-decoration:underline;text-underline-offset:3px}
.row-link{color:var(--subtle);font:500 12px/1 var(--font);text-decoration:none}
.status-row time{color:var(--muted);font:400 12.5px/1 var(--font)}
.resume-tag{min-height:0;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--muted);font:500 12px/1.4 var(--font)}
.resume-unresolved{border-color:#f5d7bf;background:var(--accent-soft);color:var(--accent-strong)}
.row-stage{display:inline-flex;align-items:center;gap:6px;padding:3px 9px 3px 8px;border:0;border-radius:999px;background:#f1efec;color:#4b5563;font:500 12px/1.4 var(--font)}
.row-stage::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.row-stage[data-stage=in_review]{background:#fdf6d3;color:#8a6a00}
.row-stage[data-stage=submitted]{background:#e8f0fe;color:#1d4ed8}
.row-stage[data-stage=interviewing]{background:#f1ecfe;color:#6d28d9}
.row-stage[data-stage=offer]{background:#e7f6ec;color:#15803d}

/* Buttons */
:is(.primary,.intake-primary,.plan-action button,.primary-link,.workflow-primary,.approve,.snapshot-apply-button){min-height:36px;padding:8px 16px;border:1px solid var(--accent-strong);border-radius:7px;background:var(--accent-strong);color:#fff;font:600 13.5px/1.3 var(--font);box-shadow:0 1px 2px #0000001a}
:is(.primary,.intake-primary,.plan-action button,.workflow-primary,.approve,.snapshot-apply-button):not(:disabled):hover{background:#bf4b08;border-color:#bf4b08;color:#fff}
:is(.primary,.intake-primary,.workflow-primary,.approve,.snapshot-apply-button):disabled{background:#efedea;border-color:#e7e4e0;color:#9aa1ab;box-shadow:none}
:is(.quiet-button,.settings-link,.reopen-content){min-height:34px;padding:7px 12px;border:1px solid var(--line);border-radius:7px;background:var(--panel);color:var(--ink);font:500 13px/1.3 var(--font);text-decoration:none}
:is(.quiet-button,.settings-link,.reopen-content):hover{background:var(--hover)}

/* The sticky action bar appears only when there is something to act on */
.workflow:has(.workflow-primary:disabled) .workflow-actions{display:none}
.workflow-actions{background:#ffffffeb;border-top:1px solid var(--line);box-shadow:none}

/* Breadcrumbs */
.task-context{display:flex;justify-content:flex-start;gap:8px;width:100%;max-width:none;margin:0 0 14px;color:var(--subtle);font:400 13px/1.4 var(--font)}
.task-context a{color:var(--muted);text-decoration:none}
.task-context a:hover{color:var(--ink)}

/* Review */
.review-empty-layout{display:block;max-width:1512px;min-height:0;margin:0;padding:36px var(--content-pad,48px);text-align:left}
.review-complete{width:100%;max-width:none;margin:24px 0 0;padding:56px 24px;border:1px dashed #dcd8d2;border-radius:10px;background:var(--panel);text-align:center}
.review-complete h1{font-size:18px}
.review-complete p{margin:6px 0 16px;color:var(--muted)}
.review-complete a{display:inline-block;padding:9px 14px;border:1px solid var(--line);border-radius:7px;color:var(--ink);font:500 13px/1 var(--font);text-decoration:none}
.queue-item[aria-pressed=true]{box-shadow:inset 3px 0 var(--accent)}
.detail-wrap{border-color:var(--line);box-shadow:none}

/* Interviews */
.hero{margin-bottom:20px;padding:0}
.hero-count{color:var(--muted);font-size:13px}
.workspace{display:grid;grid-template-columns:260px minmax(0,1fr);gap:20px;align-items:start;min-height:0;background:transparent;box-shadow:none}
.workspace>aside{padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.list-heading{display:flex;justify-content:space-between;align-items:center;margin:0 0 12px}
.list-heading h2{font:600 14px/1.3 var(--font)}
.list-heading span{color:var(--muted);font-size:12px;background:transparent}
.filters{display:grid;grid-template-columns:repeat(2,1fr);gap:2px;margin-bottom:12px;padding:3px;border:0;border-radius:8px;background:#f1efec}
.filters a{display:grid;place-items:center;min-height:28px;border:0;border-radius:6px;color:var(--muted);font:500 11.5px/1 var(--font);text-decoration:none;text-transform:capitalize}
.filters a[aria-current=page]{background:var(--panel);color:var(--ink);box-shadow:0 1px 2px #0000001a}
.list-empty{padding:16px 4px;color:var(--muted);font-size:12.5px;text-align:center}
.interview-card[aria-current]{border-color:#f5d7bf;box-shadow:inset 3px 0 var(--accent)}
.workspace>.detail{display:grid;place-items:center;min-height:280px;border:1px solid var(--line);border-radius:10px;box-shadow:none}
.empty-state h3{font:600 16px/1.3 var(--font);letter-spacing:-.01em}
.empty-state p{color:var(--muted);font-size:13px}
.detail-tabs a[aria-current]{border-color:var(--accent);color:var(--ink)}
section.editor[aria-label="Interview requests"]{max-width:none}
.interview-request-disclosure{padding:4px 16px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.interview-request-disclosure summary{list-style:none;cursor:pointer;font:500 13.5px/1.4 var(--font)}
.interview-request-disclosure summary::-webkit-details-marker{display:none}
.interview-request-disclosure summary::before{content:"+";display:inline-block;width:18px;color:var(--accent)}

/* Profile and forms */
.editor{max-width:940px}
.editor fieldset{position:relative;padding:56px 24px 24px;border:1px solid var(--line);border-radius:10px;background:var(--panel);box-shadow:none}
.editor legend{position:absolute;top:20px;left:24px;padding:0;color:var(--ink);font:600 15px/1.3 var(--font)}
.editor h2{margin:28px 0 4px;padding:20px 0 0;border-top:1px solid var(--line-soft);border-bottom:0;color:var(--ink);font:600 13px/1.4 var(--font)}
.editor label{margin:14px 0;color:#4b5563;font:500 12.5px/1.4 var(--font)}
.editor :is(input:not([type=checkbox]),textarea,select){margin-top:6px;padding:8px 11px;border:1px solid #e2dfda;border-radius:7px;color:var(--ink);font:400 14px/1.6 var(--font)}
.editor :is(input,textarea,select):focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px #ea6a1f22}
.editor :is(p,li,.preference-hint){color:var(--muted);font:400 12.5px/1.6 var(--font)}
#education>*+*,#experiences>*+*{border-top:1px dashed var(--line)}
.account-panel,.tile{border-color:var(--line);box-shadow:none}

/* Welcome and intake */
body.welcome-shell{background:var(--paper)}
body.welcome-shell>header{min-height:64px;background:var(--panel);border-bottom:1px solid var(--line)}
body.welcome-shell>header>.workspace-brand{color:var(--ink)}
.source-tabs{background:#f6f4f1}
.source-tabs button[aria-selected=true]{background:var(--panel);border-color:var(--line);color:var(--ink);box-shadow:0 1px 2px #0000000f}
`;

/** Move inline style blocks into a lower cascade layer and append the theme on top. */
export function applyTheme(html: string): string {
  if (!html.includes("<style") || html.includes('data-careeros-theme')) return html;
  const layered = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (_match, attributes: string, css: string) => `<style${attributes}>@layer legacy{${css}}</style>`);
  const themed = `<style data-careeros-theme>${theme}</style>`;
  return layered.includes("</head>") ? layered.replace("</head>", `${themed}</head>`) : layered.replace("</style>", `</style>${themed}`);
}
