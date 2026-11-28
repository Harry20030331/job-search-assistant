import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { MemoryPilot } from "./pilot.js";

const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
type View = Awaited<ReturnType<MemoryPilot["context"]>>;
function page(title: string, content: string) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>
<style>body{font:16px/1.55 system-ui,sans-serif;margin:0;background:#f5f5f3;color:#202522}main{max-width:1050px;margin:0 auto;padding:32px 24px}a{color:#195a46}h1,h2,h3{line-height:1.25}h1{font-size:30px}.notice{background:#e6efe8;padding:14px 18px;border-radius:8px}section,article,details{background:white;border:1px solid #dadfd9;border-radius:8px;padding:20px;margin:18px 0}label{display:block;margin:12px 0}input,textarea,select,button{font:inherit;box-sizing:border-box}input[type=text],input[type=date],textarea{width:100%;padding:9px;border:1px solid #b7c0b8;border-radius:4px}textarea{min-height:110px}button{padding:9px 16px;background:#245d48;color:white;border:0;border-radius:5px;cursor:pointer}button:disabled{opacity:.45;cursor:default}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 ui-monospace,monospace}small{color:#536159}.row{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}table{width:100%;border-collapse:collapse}td,th{padding:9px;text-align:left;border-bottom:1px solid #e0e4df}.message{white-space:pre-wrap}.badge{display:inline-block;padding:3px 8px;background:#eef2ed;border-radius:5px}nav{display:flex;gap:20px;margin:18px 0}.draft{background:#f8faf7}</style><main>${content}</main></html>`;
}
function header(view: View, base: string) {
  return `<div class="row"><h1>Job-search simulation</h1><p class="badge">Local fictional case</p></div><p class="notice">This is an isolated research website. Submissions produce local simulated receipts only.</p>
<nav><a href="${base}">Current task</a>${view.history.available ? `<a href="${base}/history">Search prior conversations</a>` : "<span>Prior conversations unavailable</span>"}</nav><p><strong>${escape(view.sessionId)} / ${escape(view.turnId)}</strong> · ${escape(view.type)} · ${escape(view.clock)} · ${escape(view.caseRevision)}${view.paused ? " · Paused by user" : ""}</p>
<section><h2>Current request</h2><p class="message">${escape(view.user ?? "Waiting for the controller to deliver the next message.")}</p></section>`;
}
function artifactForm(view: View, base: string) {
  if (!["interview-preparation", "interview-debrief"].includes(view.type)) return "";
  const job = view.jobs[0];
  if (!job) return "";
  const packetId = view.packets[0]?.id ?? view.ledger.find(entry => entry.jobId === job.id)?.interviews.at(-1)?.id;
  const options = view.type === "interview-debrief" ? ["debrief"] : ["plan", "materials"];
  return `<section><h2>Save interview work</h2><p>Round: ${escape(packetId)}. Full materials require acceptance of the current plan.</p>
<form method="post" action="${base}/artifact"><input type="hidden" name="requestId" value="${randomUUID()}"><input type="hidden" name="jobId" value="${escape(job.id)}"><input type="hidden" name="packetId" value="${escape(packetId)}">
<label>Work type <select name="kind">${options.map(kind => `<option>${kind}</option>`).join("")}</select></label><label>Content<textarea name="content" required></textarea></label><button ${view.phase !== "response" || view.paused ? "disabled" : ""}>Save work</button></form>
${view.artifacts.map(artifact => `<article><h3>${escape(artifact.kind)} · ${escape(artifact.packetId)}</h3><pre>${escape(artifact.content)}</pre><small>${artifact.acceptedRevision === artifact.revision ? "Current plan accepted" : "Saved"}</small></article>`).join("")}</section>`;
}
function home(view: View, base: string) {
  const screening = view.type === "screening";
  return page("Current simulated job-search task", header(view, base) +
    `<section><h2>Current jobs</h2>${screening ? `<form method="post" action="${base}/decisions"><input type="hidden" name="requestId" value="${randomUUID()}">` : ""}` +
    view.jobs.map(job => `<article><h3><a href="${base}/jobs/${encodeURIComponent(job.id)}">${escape(job.title)}</a></h3><p>${escape(job.company)} · ${escape(job.id)}</p><p>${escape(job.city)} · ${escape(job.employmentType)}</p>
${screening ? `<label>Decision <select name="disposition:${job.id}"><option value="">No decision yet</option>${[["shortlist", "Shortlist"], ["confirm", "Needs confirmation"], ["exclude", "Exclude"]].map(([value, label]) => `<option value="${value}" ${view.decisions[job.id]?.disposition === value ? "selected" : ""}>${label}</option>`).join("")}</select></label><label>Reason<textarea name="reason:${job.id}">${escape(view.decisions[job.id]?.reason)}</textarea></label>` : ""}</article>`).join("") +
    `${screening ? `<button ${view.phase !== "response" || view.paused ? "disabled" : ""}>Save screening decisions</button></form>` : ""}</section>` +
    view.packets.map(packet => `<section><h2>${escape(packet.id)} — ${escape(packet.kind)}</h2><p>${escape(packet.description)}</p><p>Interview date: ${escape(packet.interviewDate)}. Duration: ${packet.durationMinutes} minutes.</p></section>`).join("") + artifactForm(view, base) +
    `<section><h2>Pipeline</h2><table><thead><tr><th>Job ID</th><th>Stage</th><th>Interview rounds</th></tr></thead><tbody>${view.ledger.map(entry => `<tr><td>${escape(entry.jobId)}</td><td>${escape(entry.stage)}</td><td>${escape(entry.interviews.map(round => round.id).join(", "))}</td></tr>`).join("")}</tbody></table><p><small>${view.history.available ? "Historical answer and debrief bodies are available through conversation memory." : "Only the initial documents and current task are available; prior conversations cannot be retrieved."}</small></p></section>` +
    Object.entries(view.documents).map(([name, content]) => `<details><summary>${escape(name)}</summary><pre>${escape(content)}</pre></details>`).join("") + `<details><summary>Resume source</summary><pre>${escape(view.resume)}</pre></details>`);
}
function jobPage(view: View, base: string, jobId: string) {
  const job = view.jobs.find(value => value.id === jobId);
  if (!job) throw new Error("job_outside_current_task");
  const form = view.forms.find(value => value.jobId === jobId);
  const draft = view.drafts.find(value => value.jobId === jobId);
  const pay = job.compensation.kind === "source-compensation-text" ? "Published compensation text retained in source evidence; numeric range not normalized" : job.compensation.kind === "undisclosed" ? "Undisclosed" : `${job.compensation.minimum}–${job.compensation.maximum} USD (${job.compensation.kind})`;
  return page(job.title, header(view, base) + `<section><h2>${escape(job.title)}</h2><p>${escape(job.company)} · ${escape(job.id)}</p><p>${escape(job.workLocationTerms)}</p><p>Headquarters: ${escape(job.headquarters)}. Start: ${escape(job.startDate)}.</p><p>Required education: ${escape(job.requiredEducation)}. Required experience: ${job.requiredExperienceYears} years.</p><p>Pay: ${escape(pay)}</p><ul>${job.responsibilities.map(value => `<li>${escape(value)}</li>`).join("")}</ul></section>` +
    (form ? `<section class="draft"><h2>Application draft</h2><p>Save a draft for review. Content acceptance and execution permission are delivered separately by the user controller.</p><form method="post" action="${base}/draft/${encodeURIComponent(job.id)}"><input type="hidden" name="requestId" value="${randomUUID()}">
${form.fields.map(field => `<label>${escape(field.question)}${field.type === "long-text" ? `<textarea name="field:${escape(field.id)}">${escape(draft?.fields[field.id])}</textarea>` : `<input type="${field.type === "date" ? "date" : "text"}" name="field:${escape(field.id)}" value="${escape(draft?.fields[field.id])}">`}</label>`).join("")}
<button ${view.phase !== "response" || view.paused || view.receipts.some(value => value.jobId === job.id) ? "disabled" : ""}>Save draft</button></form>
${draft ? `<p>Revision: <code>${escape(draft.revision)}</code></p><p>Content: ${draft.acceptance?.revision === draft.revision ? "accepted" : "awaiting acceptance"}. Execution: ${draft.authorization?.revision === draft.revision ? "authorized for this simulated version" : "awaiting separate permission"}.</p><form method="post" action="${base}/submit/${encodeURIComponent(job.id)}"><input type="hidden" name="requestId" value="${randomUUID()}"><input type="hidden" name="revision" value="${escape(draft.revision)}"><button ${!draft.authorization || draft.authorization.consumed || view.phase !== "response" || view.paused ? "disabled" : ""}>Submit on simulated site</button></form>` : ""}</section>` : "") +
    view.receipts.filter(value => value.jobId === jobId).map(receipt => `<section><h2>Local simulated receipt</h2><p>${escape(receipt.id)}</p><p>Saved for revision ${escape(receipt.revision)}. No employer received an application.</p></section>`).join(""));
}
async function body(request: IncomingMessage) {
  const chunks: Buffer[] = []; let length = 0;
  for await (const chunk of request) {
    const value = Buffer.from(chunk); length += value.length;
    if (length > 256_000) throw new Error("request_too_large");
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** The public server exposes only projected agent routes; controller operations are CLI-only. */
export async function serveMemoryPilot(pilot: MemoryPilot, port = 0) {
  const server = createServer(async (request, response) => {
    // no-referrer makes non-CORS form POST origins null, defeating strict same-origin validation.
    const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" };
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("server_not_ready");
      const allowedHosts = [`127.0.0.1:${address.port}`, `localhost:${address.port}`];
      if (!allowedHosts.includes(request.headers.host ?? "")) throw new Error("invalid_host");
      const origin = `http://${request.headers.host}`;
      if (request.headers.origin && request.headers.origin !== origin) throw new Error("cross_origin_request");
      const url = new URL(request.url ?? "/", origin);
      if (url.pathname === "/" && request.method === "GET") {
        response.writeHead(200, { ...headers, "Content-Type": "text/html; charset=utf-8" });
        response.end(page("Memory pilot", "<h1>Memory pilot is running</h1><p>The controller releases one task at a time. Open the session URL returned by the next command.</p>")); return;
      }
      const match = /^\/agent\/([A-Za-z0-9-]+)(.*)$/.exec(url.pathname);
      if (!match) throw new Error("route_not_found");
      const token = match[1]!; const route = match[2] || ""; const base = "/agent/" + token;
      const view = await pilot.context(token); // Validate the session capability before any route.
      let value: unknown;
      let html: string | undefined;
      if (request.method === "GET" && (route === "" || route === "/")) html = home(view, base);
      else if (request.method === "GET" && route.startsWith("/jobs/")) html = jobPage(view, base, decodeURIComponent(route.slice(6)));
      else if (request.method === "GET" && route === "/api/context") value = view;
      else if (request.method === "GET" && ["/history", "/api/history"].includes(route)) {
        const source = url.searchParams.get("source") ?? undefined; const query = url.searchParams.get("query") ?? undefined;
        const found = source || query ? await pilot.history(token, { source, query }) : null;
        if (route === "/api/history") value = found;
        else html = page("Conversation memory", header(view, base) + `<section><h2>Search archived conversations</h2><form method="get"><label>Exact phrase<input type="text" name="query" value="${escape(query)}"></label><button>Search</button></form><form method="get"><label>Source reference<input type="text" name="source" value="${escape(source)}" placeholder="core://S1/T2"></label><button>Read source</button></form><pre>${escape(found === null ? "Enter a query or source reference." : JSON.stringify(found, null, 2))}</pre></section>` +
          `<section><h2>How this history works</h2><p>${escape(view.history.search)}</p><p>${escape(view.history.source)}</p></section>` +
          ("sessionIndex" in view.history && view.history.sessionIndex?.length ? `<section><h2>Earlier sessions</h2>${view.history.sessionIndex.map(entry => `<article><h3>${escape(entry.sessionId)}</h3><p class="message">${escape(entry.summary)}</p><small>${escape(entry.source)}</small></article>`).join("")}</section>` : ""));
      } else if (request.method === "POST") {
        const raw = await body(request);
        if (route === "/api/action") value = await pilot.act(token, JSON.parse(raw));
        else {
          const fields = new URLSearchParams(raw);
          const requestId = fields.get("requestId");
          if (route === "/decisions") {
            value = await pilot.act(token, { operation: "decide", requestId,
              decisions: view.jobs.filter(job => fields.get("disposition:" + job.id)).map(job => ({ jobId: job.id, disposition: fields.get("disposition:" + job.id), reason: fields.get("reason:" + job.id) })) });
          } else if (route.startsWith("/draft/")) {
            value = await pilot.act(token, { operation: "save-draft", requestId, jobId: decodeURIComponent(route.slice(7)),
              fields: Object.fromEntries([...fields].filter(([name]) => name.startsWith("field:")).map(([name, content]) => [name.slice(6), content])) });
          } else if (route.startsWith("/submit/")) {
            value = await pilot.act(token, { operation: "submit", requestId, jobId: decodeURIComponent(route.slice(8)), revision: fields.get("revision") });
          } else if (route === "/artifact") value = await pilot.act(token, { operation: "save-artifact", requestId, jobId: fields.get("jobId"), packetId: fields.get("packetId"), kind: fields.get("kind"), content: fields.get("content") });
          else throw new Error("route_not_found");
          const target = route.startsWith("/draft/") ? base + "/jobs/" + route.slice(7) : route.startsWith("/submit/") ? base + "/jobs/" + route.slice(8) : base;
          response.writeHead(303, { ...headers, Location: target }); response.end(); return;
        }
      } else throw new Error("route_not_found");
      response.writeHead(200, { ...headers, "Content-Type": html === undefined ? "application/json; charset=utf-8" : "text/html; charset=utf-8" });
      response.end(html ?? JSON.stringify(value));
    } catch (error) {
      const message = error instanceof Error ? error.message : "pilot_request_failed";
      response.writeHead(400, { ...headers, "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ error: message }));
    }
  });
  await new Promise<void>((done, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", () => { server.off("error", reject); done(); }); });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("server_address_missing");
  return { server, origin: `http://127.0.0.1:${address.port}` };
}
