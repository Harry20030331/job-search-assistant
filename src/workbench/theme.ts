import { noticeHost } from "./notifications.js";
/**
 * CareerOS theme. Every legacy <style> block is moved into `@layer legacy`,
 * and this stylesheet stays unlayered, so it wins the cascade without !important.
 * Palette: warm neutrals, one orange accent for brand and selection, semantic stage colors.
 */
export const theme = `
:root,body{--font:Inter,Arial,sans-serif;--ink:#322924;--muted:#71665e;--subtle:#83786f;--line:#e6ded7;--line-soft:#f0eae4;--paper:#faf7f3;--panel:#fff;--hover:#f3eee8;--accent:#a75035;--accent-strong:#92412b;--accent-soft:#f4e6dd;--rail:208px}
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
.tab-count{display:inline-grid;place-items:center;min-width:20px;height:18px;padding:0 6px;border-radius:9px;background:#f0eae4;color:var(--muted);font:500 11px/1 var(--font)}
.status-filter[aria-pressed=true] .tab-count{background:var(--accent);color:#fff}
.status-table th{padding:10px 14px;border-bottom:1px solid var(--line);background:var(--panel);color:var(--subtle);font:500 12px/1.4 var(--font);letter-spacing:0;text-transform:none}
.status-row td{padding:13px 14px;border-bottom:1px solid var(--line-soft);vertical-align:middle}
.status-row:last-child td{border-bottom:0}
.status-row:hover{background:#fcfbfa}
.status-row:has(input:checked){background:var(--accent-soft)}
.company-cell{display:flex;align-items:center;gap:12px}
.company-avatar{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:8px;color:#fff;font:600 14px/1 var(--font)}
.company-avatar[data-tone="0"]{background:#806c68}.company-avatar[data-tone="1"]{background:#61767b}.company-avatar[data-tone="2"]{background:#917554}
.company-avatar[data-tone="3"]{background:#6b7c70}.company-avatar[data-tone="4"]{background:#936e66}.company-avatar[data-tone="5"]{background:#797286}
.company-line{color:var(--ink);font:600 14px/1.4 var(--font)}
.row-location{margin-top:2px;color:var(--muted);font:400 12.5px/1.4 var(--font)}
.role{color:var(--ink);font:400 14px/1.45 var(--font);text-decoration:none}
.role:hover{color:var(--accent-strong);text-decoration:underline;text-underline-offset:3px}
.row-link{color:var(--subtle);font:500 12px/1 var(--font);text-decoration:none}
.status-row time{color:var(--muted);font:400 12.5px/1 var(--font)}
.resume-tag{min-height:0;padding:2px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--muted);font:500 12px/1.4 var(--font)}
.resume-unresolved{border-color:#f5d7bf;background:var(--accent-soft);color:var(--accent-strong)}
.row-stage{display:inline-flex;align-items:center;white-space:nowrap;gap:6px;padding:3px 9px 3px 8px;border:0;border-radius:999px;background:#f0eae4;color:#4b5563;font:500 12px/1.4 var(--font)}
.row-stage::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.row-stage[data-stage=in_review]{background:#f5edde;color:#745627}
.row-stage[data-stage=submitted]{background:#e9eeed;color:#475d61}
.row-stage[data-stage=interviewing]{background:#eee9ef;color:#66566c}
.row-stage[data-stage=offer]{background:#e8eee8;color:#46604e}

/* Buttons */
:is(.primary,.intake-primary,.plan-action button,.primary-link,.workflow-primary,.approve,.snapshot-apply-button){min-height:36px;padding:8px 16px;border:1px solid var(--accent-strong);border-radius:7px;background:var(--accent-strong);color:#fff;font:600 13.5px/1.3 var(--font);box-shadow:0 1px 2px #0000001a}
:is(.primary,.intake-primary,.plan-action button,.workflow-primary,.approve,.snapshot-apply-button):not(:disabled):hover{background:#793622;border-color:#793622;color:#fff}
:is(.primary,.intake-primary,.workflow-primary,.approve,.snapshot-apply-button):disabled{background:#efedea;border-color:#e7e4e0;color:#83786f;box-shadow:none}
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
.filters{display:grid;grid-template-columns:repeat(2,1fr);gap:2px;margin-bottom:12px;padding:3px;border:0;border-radius:8px;background:#f0eae4}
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
.editor :is(input,textarea,select):focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px #a7503522}
.editor :is(p,li,.preference-hint){color:var(--muted);font:400 12.5px/1.6 var(--font)}
#education>*+*,#experiences>*+*{border-top:1px dashed var(--line)}
.account-panel,.tile{border-color:var(--line);box-shadow:none}

/* Welcome and intake */
body.welcome-shell{background:var(--paper)}
body.welcome-shell>header{min-height:64px;background:var(--panel);border-bottom:1px solid var(--line)}
body.welcome-shell>header>.workspace-brand{color:var(--ink)}
.source-tabs{background:#f6f4f1}
.source-tabs button[aria-selected=true]{background:var(--panel);border-color:var(--line);color:var(--ink);box-shadow:0 1px 2px #0000000f}
/* Shared recording and personal workspace layout. */
.welcome-shell .workspace-brand .brand-name{font-weight:600}
.welcome-shell .workspace-brand .brand-mark svg path{fill:#eb7024}
.source-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
.upload-zone{min-height:210px;background:var(--paper);border:1px dashed #cbbcaf;border-radius:12px}
#resume-sheet:has(canvas){position:relative;width:min(100%,680px);margin:16px auto;overflow:hidden;border:1px solid var(--line);background:white;box-shadow:0 5px 25px #392a1810}
#resume-sheet canvas{display:block;width:100%;height:auto}
#resume-sheet:has(canvas)::after{content:"";position:absolute;inset:0 0 auto;height:16%;background:linear-gradient(transparent,#b4684020);border-bottom:1px solid #b4684070;animation:resume-scan 3s ease-in-out infinite alternate}
@keyframes resume-scan{from{top:0}to{top:84%}}
@media(prefers-reduced-motion:reduce){#resume-sheet:has(canvas)::after{animation:none;display:none}}
.status-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:0 0 16px;min-height:38px}
.status-toolbar .search-refresh,.status-toolbar .workflow{margin:0}
.status-toolbar .workflow-actions{position:static;padding:0;background:transparent;border:0;box-shadow:none}
body.status-workspace{padding-bottom:32px}
.row-role>.resume-tag:not(.resume-unresolved){position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden;white-space:nowrap;padding:0;border:0}
.row-role>.resume-unresolved{display:table;margin-top:5px}
.demo-interview-button{white-space:nowrap}
a.row-stage{text-decoration:none}a.row-stage:hover{text-decoration:underline;text-underline-offset:3px}
.required-mark{color:#a64330}
.profile-actions{display:flex;gap:14px;align-items:center}
.profile-overview{max-width:940px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:clamp(18px,3vw,32px)}
.profile-overview section+section{margin-top:20px;padding-top:16px;border-top:1px solid var(--line)}
.profile-overview h2{font-size:16px;margin:0 0 8px}
.profile-overview p{margin:5px 0;white-space:pre-line;overflow-wrap:anywhere;color:var(--muted)}
.profile-overview[hidden],.editor[hidden]{display:none}
.workspace>.detail:has(.detail-tabs){display:block}
.prep-columns{display:grid;grid-template-columns:minmax(0,2fr) minmax(170px,1fr);gap:16px;align-items:start}
.prep-columns{--soft:#f4eee8}.plan-head~.time-bar{--accent-0:#98543d;--accent-1:#b5826c;--accent-2:#c9ab97;--accent-3:#ddd1c5}
.plan-sections .deliverable{background:var(--paper);color:var(--muted)}
.plan-sections .section-copy h4{margin:14px 0 4px;color:var(--ink)}
.prep-rail{display:grid;gap:12px}.prep-rail .panel{margin:0}
.plan-sections details.plan-section{display:block}.plan-section .section-copy{margin:10px 0 0}.plan-section summary{cursor:pointer;color:var(--ink);font-weight:600}
.plan-section summary span{margin-left:8px;color:var(--muted);font-weight:400}
@media(max-width:850px){.prep-columns{grid-template-columns:1fr}}
#workspace-notices{position:fixed;z-index:45;left:max(16px,env(safe-area-inset-left));bottom:max(16px,env(safe-area-inset-bottom));max-width:min(380px,calc(100vw - 32px));max-height:45vh;overflow:auto;display:grid;gap:6px;pointer-events:none}
#workspace-toast:not(:empty),#workspace-notices .interview-notice{pointer-events:auto;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px 14px;box-shadow:0 4px 22px #392a1819;font:500 13px/1.5 var(--font)}
#workspace-toast:not(:empty){display:flex;align-items:center;justify-content:space-between;gap:16px}
#workspace-toast button{border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:16px}
#workspace-notices .interview-notifications{position:static;padding:0;margin:0;background:transparent}
`;

/** Move inline style blocks into a lower cascade layer and append the theme on top. */
export function applyTheme(html: string): string {
  if (html.includes('<body class="workspace">') && html.includes('href="/assets/walkthrough.css"')) return html;
  if (!html.includes("<style") || html.includes('data-careeros-theme')) return html;
  const layered = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (_match, attributes: string, css: string) => `<style${attributes}>@layer legacy{${css}}</style>`);
  const themed = `<link rel="icon" type="image/svg+xml" href="/assets/careeros-mark.svg"><style data-careeros-theme>${theme}</style>`;
  const page = layered.replace("</body>", noticeHost + "</body>");
  return page.includes("</head>") ? page.replace("</head>", `${themed}</head>`) : page.replace("</style>", `</style>${themed}`);
}
