import type { readProfileEditor } from "./profileStore.js";
import type { ReviewItem } from "../review/reviewStore.js";

function walkthroughPage(route: "profile" | "review", title: string, body: string, data: unknown) {
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  const current = 'aria-current="page"';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#faf7f3">
  <title>${title} · CareerOS</title>
  <link rel="icon" href="/assets/careeros-mark.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/InterVariable.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/walkthrough.css">
  <script type="module" src="/assets/walkthrough-${route}.js"></script>
</head>
<body class="workspace">
  <a class="skip" href="#content">Skip to content</a>
  <header class="workspace-header">
    <div class="header-wrap">
      <a class="brand" href="/" aria-label="CareerOS home"><img src="/assets/careeros-mark.svg" alt="" width="29" height="29"><span>CareerOS</span></a>
      <nav id="main-nav" aria-label="Workspace">
        <a href="/profile" ${route === "profile" ? current : ""}><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>Profile</a>
        <a href="/status/us" ${route === "review" ? current : ""} aria-label="Status – Applications" title="Applications"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 5V3h8v2M3 11h18M10 11v3h4v-3"/></svg>Status</a>
      </nav>
      <a class="workspace-return" href="/">← My workspace</a>
    </div>
  </header>
  <main id="content" tabindex="-1">${body}</main>
  <aside id="notifications" aria-live="polite" aria-atomic="true" aria-label="Notifications"></aside>
<script type="application/json" id="walkthrough-data">${json}</script>
</body>
</html>
`;
}

export function walkthroughProfile(data: Awaited<ReturnType<typeof readProfileEditor>>, personal = false) {
  const { candidate, policy, token, profileRevision } = data;
  return walkthroughPage("profile", "Profile & Preferences", '<div id="profile-content"><h1>Profile &amp; Preferences</h1></div>' + (personal ? '<section data-search-refresh-placeholder></section>' : ''), {candidate, policy, token, profileRevision, editable:data.editable, personal});
}

export function walkthroughReview(items: ReviewItem[], preparing: number, project?: string) {
  const intro = project ? "My work on " + project + " sparked my interest in how systems recover from failures." : "I’m interested in building reliable data pipelines for machine learning.";
  const drafts = items.map(item => ({
    applicationId: item.applicationId, snapshotId: item.snapshotId, company: item.company, title: item.title,
    revision: item.desiredState?.revision ?? 0, approved: item.decision.state === "approved",
    questions: item.questions.map(q => ({id:q.id, prompt:q.prompt, options:q.options, value:q.selectedOptionId ?? q.draftAnswer ?? "",
      suggestion:q.id === "role-interest" ? intro + " I’d like to help " + item.company + " recover interrupted jobs." : ""}))
  }));
  const body = `<section class="page pipe-page review-page"><a class="review-back" href="/status/us?stage=in_review">← Applications</a>
    <h1>Review applications</h1><div id="prepare-progress" role="status">${preparing ? "Preparing applications…" : ""}</div>
    <div class="review-items" id="questions"></div>
    <details class="filled-drafts" id="ready" hidden><summary></summary><ul></ul></details>
    <div class="review-actions"><span role="status" id="guidance"></span><button class="btn primary" id="review-action" hidden></button></div>
    ${!items.length && !preparing ? '<p class="pipe-empty">Choose a shortlisted role to prepare an application.</p>' : ""}</section>`;
  return walkthroughPage("review", "Review applications", body, {drafts,preparing});
}
