import { readFile } from "node:fs/promises";
import type { ServerResponse } from "node:http";
/** Fixed local asset path; no user-controlled filesystem lookup. */
export async function serveWorkspaceFont(response: ServerResponse) {
  const bytes = await readFile(new URL("./assets/InterVariable.woff2", import.meta.url));
  response.writeHead(200, { "content-type": "font/woff2", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" });
  response.end(bytes);
}

const visitorAssets = new Map<string, [URL, string]>();
for (const name of ["walkthrough-common.js", "walkthrough-profile.js", "walkthrough-review.js", "walkthrough.css", "Alex-Liu-Resume.pdf"]) {
  const type = name.endsWith(".css") ? "text/css" : name.endsWith(".pdf") ? "application/pdf" : "text/javascript";
  visitorAssets.set("/assets/" + name, [new URL("./assets/" + name, import.meta.url), type]);
}
export async function serveWalkthroughAsset(path: string, response: ServerResponse) {
  const asset = visitorAssets.get(path);
  if (!asset) return false;
  const bytes = await readFile(asset[0]);
  response.writeHead(200, { "content-type": asset[1], "x-content-type-options": "nosniff" });
  response.end(bytes);
  return true;
}

const coverAssets = new Map<string, [URL, string]>();
for (const name of ["landing.css", "cover-prism-warm.css", "cover-transition.css"]) {
  coverAssets.set("/assets/" + name, [new URL("./assets/" + name, import.meta.url), "text/css"]);
}
coverAssets.set("/assets/careeros-mark.svg", [new URL("./assets/careeros-mark.svg", import.meta.url), "image/svg+xml"]);
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  coverAssets.set("/assets/" + name, [new URL("../../node_modules/pdfjs-dist/build/" + name, import.meta.url), "text/javascript"]);
}
coverAssets.set("/assets/resume-preview.mjs", [new URL("./assets/resume-preview.mjs", import.meta.url), "text/javascript"]);

export async function serveWelcomeAsset(path: string, response: ServerResponse): Promise<boolean> {
  const asset = coverAssets.get(path);
  if (!asset) return false;
  const bytes = await readFile(asset[0]);
  response.writeHead(200, { "content-type": asset[1], "x-content-type-options": "nosniff" });
  response.end(bytes);
  return true;
}

export const transitionHead = `<link rel="stylesheet" href="/assets/cover-transition.css">
<script>for(const event of ['pagereveal','pageswap'])addEventListener(event,e=>{e.viewTransition?.ready.catch(()=>{})});</script>`;
