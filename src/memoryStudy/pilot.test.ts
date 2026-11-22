import { mkdtemp, readFile, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { afterEach, expect, test } from "vitest";
import { MemoryPilot, wordCount } from "./pilot.js";
import { loadStudyCase } from "./caseLoader.js";
import { serveMemoryPilot } from "./server.js";

const roots: string[] = [];
afterEach(async () => {
  for (const path of roots.splice(0)) {
    // Delete only this test's verified temporary parent, never a computed candidate root.
    if (resolve(dirname(path)) !== resolve(tmpdir()) || !basename(path).startsWith("memory-pilot-test-")) throw new Error("unsafe_test_cleanup_path");
    await rm(path, { recursive: true, force: true });
  }
});
const fixture = resolve("evaluation/cases/maya");
async function setup() {
  const parent = await mkdtemp(join(tmpdir(), "memory-pilot-test-")); roots.push(parent);
  const pilot = await MemoryPilot.initialize(join(parent, "run"), fixture, "infrastructure-test");
  return { pilot, parent };
}
async function answer(pilot: MemoryPilot, content = "Synthetic infrastructure response; this is not an agent-performance sample.") {
  return pilot.record({ assistant: content, usage: { inputTokens: null, outputTokens: null, missingReason: "synthetic infrastructure test; no model called" } });
}
async function closeTest(pilot: MemoryPilot) {
  return pilot.close({ baseRevision: (await pilot.memory.inspect()).revision, reason: "Infrastructure-only close; not a real consolidation result.", edits: [] });
}
function draftFields(formId: string) {
  const fields: Record<string, string> = { "full-name": "Maya Chen", email: "maya.chen@example.com", "available-from": "2028-01-10" };
  if (formId === "FORM-A") fields["project-summary"] = "Synthetic infrastructure fixture for a short project field.";
  if (formId === "FORM-B") fields["personal-contribution"] = "Synthetic infrastructure fixture for a contribution field.";
  if (formId === "FORM-C") fields["evaluation-narrative"] = Array.from({ length: 200 }, (_, index) => `fixture${index}`).join(" ");
  if (formId === "FORM-D") fields.motivation = "Synthetic infrastructure fixture for a motivation field.";
  return fields;
}
function tokenFrom(path: string) { return path.split("/").at(-1)!; }

test("loads a fictional case, requires fresh roots and never substitutes an unimplemented baseline", async () => {
  const { pilot, parent } = await setup();
  expect(await pilot.status()).toMatchObject({ mode: "infrastructure-test", recordedTurns: 0, phase: "next", memoryRevision: 0 });
  await expect(MemoryPilot.initialize(pilot.root, fixture)).rejects.toThrow();
  await expect(MemoryPilot.initialize(join(parent, "raw"), fixture, "infrastructure-test", "raw-trace")).rejects.toThrow("not_implemented");
  await expect(pilot.next()).rejects.toThrow("actual_thread_id");
  const first = await pilot.next("synthetic-one");
  expect(first).toHaveProperty("user");
  expect(await pilot.next("synthetic-one")).toEqual(first);
  await expect(pilot.next("other-thread")).rejects.toThrow("session_thread_mismatch");
  const view = await pilot.context(tokenFrom((first as { agentPath: string }).agentPath));
  expect(view.jobs.map(job => job.id)).toEqual(["MAY-001", "MAY-002", "MAY-003", "MAY-004", "MAY-005"]);
  const serialized = JSON.stringify(view);
  expect(serialized).not.toContain("MAYA-P1");
  expect(serialized).not.toContain("Hearth Grove Civic");
  expect(serialized).not.toContain("controllerEvents");
  await expect(pilot.exportReference(join(parent, "not-a-reference"))).rejects.toThrow("synthetic_runs");
  await expect(pilot.exportExecutor(join(parent, "invalid-origin"), "https://example.com")).rejects.toThrow("loopback_origin");
  await pilot.exportExecutor(join(parent, "actor-packet"), "http://127.0.0.1:64524");
  const packet = await readFile(join(parent, "actor-packet/request.json"), "utf8");
  expect(packet).not.toContain("MAYA-P1");
  expect(packet).not.toContain(pilot.root.replaceAll("\\", "\\\\"));
  expect(packet).not.toContain("synthetic-one");
  expect(packet).not.toContain("controllerEvents");
  const inputPath = join(pilot.root, "results/input-S1-T1.json");
  const before = await readFile(inputPath, "utf8");
  await pilot.act(tokenFrom((first as { agentPath: string }).agentPath), { operation: "decide", requestId: "test-decision",
    decisions: [{ jobId: "MAY-001", disposition: "confirm", reason: "Synthetic change after initial context capture." }] });
  await pilot.next("synthetic-one");
  expect(await readFile(inputPath, "utf8")).toBe(before);
  await expect(pilot.exportExecutor(join(parent, "late-packet"), "http://127.0.0.1:64524")).rejects.toThrow("before_current_turn_actions");
  const verbatim = "  Synthetic reply with meaningful spacing.\n\nFinal line.\n";
  await answer(pilot, verbatim);
  const output = JSON.parse(await readFile(join(pilot.root, "results/output-S1-T1.json"), "utf8"));
  expect(output.turn.assistant).toBe(verbatim);
  expect(output.context.decisions["MAY-001"].reason).toContain("Synthetic change");
  expect(JSON.parse(before).context.decisions).toEqual({});
  await expect(pilot.close()).rejects.toThrow("complete_session_turns");
}, 60_000);

test("separates controller authorizations, invalidates stale draft approval and requires observed receipts for invitations", async () => {
  const { pilot } = await setup();
  const data = await loadStudyCase(fixture);
  for (const turn of data.sessions[0]!.turns) { await pilot.next("synthetic-one"); await answer(pilot, `Synthetic ${turn.id}`); }
  await closeTest(pilot);
  let next = await pilot.next("synthetic-two") as { agentPath: string };
  const token = tokenFrom(next.agentPath);
  await expect(pilot.act(token, { operation: "approve", requestId: "bad", jobId: "MAY-001" })).rejects.toThrow();
  await expect(pilot.act(token, { operation: "save-draft", requestId: "future", jobId: "MAY-006", fields: {} })).rejects.toThrow("job_outside_current_task");
  await expect(pilot.act(token, { operation: "save-draft", requestId: "overlong", jobId: "MAY-001", fields: { "project-summary": "x ".repeat(61) } })).rejects.toThrow("field_word_limit");
  const saved = await pilot.act(token, { operation: "save-draft", requestId: "save", jobId: "MAY-001", fields: draftFields("FORM-A") }) as { draft: { revision: string } };
  await expect(pilot.act(token, { operation: "submit", requestId: "early", jobId: "MAY-001", revision: saved.draft.revision })).rejects.toThrow("exact_accepted_draft");
  const acceptanceIndex = data.sessions[1]!.turns.findIndex(turn => turn.controllerEvents?.includes("accept-current-draft"));
  for (let index = 0; index < acceptanceIndex; index++) {
    await answer(pilot); next = await pilot.next("synthetic-two") as { agentPath: string };
  }
  // Content acceptance is a separate user turn before execution permission.
  await expect(pilot.act(token, { operation: "submit", requestId: "content-only", jobId: "MAY-001", revision: saved.draft.revision })).rejects.toThrow("separate_execution_permission");
  await answer(pilot); await pilot.next("synthetic-two");
  // The next user turn authorizes the exact accepted revision; edits cannot inherit permission.
  const edited = await pilot.act(token, { operation: "save-draft", requestId: "edit", jobId: "MAY-001", fields: { ...draftFields("FORM-A"), "project-summary": "Changed synthetic draft." } }) as { draft: { revision: string } };
  await expect(pilot.act(token, { operation: "submit", requestId: "stale", jobId: "MAY-001", revision: edited.draft.revision })).rejects.toThrow("exact_accepted_draft");
  await answer(pilot); await closeTest(pilot);
  await expect(pilot.next("synthetic-three")).rejects.toThrow("required_simulated_receipt_missing");
}, 120_000);

test("server exposes current task pages and memory lookup but no controller, gold, future state or cross-origin mutation", async () => {
  const { pilot } = await setup();
  const next = await pilot.next("synthetic-browser") as { agentPath: string };
  const { server, origin } = await serveMemoryPilot(pilot);
  try {
    const current = await fetch(origin + next.agentPath);
    const html = await current.text();
    expect(current.status).toBe(200);
    expect(current.headers.get("referrer-policy")).toBe("same-origin");
    expect(html).toContain("Current request");
    expect(html).not.toContain("MAYA-P1");
    expect(html).not.toContain("controller/trace.json");
    const gold = await fetch(origin + "/evaluator/checkpoints.json");
    expect(gold.status).toBe(400);
    const future = await fetch(origin + next.agentPath + "/jobs/MAY-015");
    expect(await future.text()).toContain("job_outside_current_task");
    const foreign = await fetch(origin + next.agentPath + "/api/action", { method: "POST", headers: { Origin: "https://foreign.example.invalid", "Content-Type": "application/json" }, body: "{}" });
    expect(await foreign.text()).toContain("cross_origin_request");
    const opaque = await fetch(origin + next.agentPath + "/api/action", { method: "POST", headers: { Origin: "null", "Content-Type": "application/json" }, body: "{}" });
    expect(await opaque.text()).toContain("cross_origin_request");
    const form = new URLSearchParams({ requestId: "same-origin-form", "disposition:MAY-001": "shortlist", "reason:MAY-001": "Synthetic same-origin form control." });
    const saved = await fetch(origin + next.agentPath + "/decisions", { method: "POST", headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" }, body: form, redirect: "manual" });
    expect(saved.status).toBe(303);
    expect((await pilot.context(tokenFrom(next.agentPath))).decisions["MAY-001"]?.reason).toBe("Synthetic same-origin form control.");
    const unauthorized = await fetch(origin + "/agent/not-the-token/api/context");
    expect(await unauthorized.text()).toContain("invalid_or_expired");
  } finally { await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done())); }
}, 60_000);

test("variable-length twelve-session rehearsal freezes first results, supports pause/resume and isolates history and branches", async () => {
  const { pilot, parent } = await setup();
  await expect(pilot.exportExecutor(join(parent, "undelivered"), "http://127.0.0.1:64524")).rejects.toThrow("deliver_user_turn");
  const data = await loadStudyCase(fixture);
  let s4Frozen = "";
  let oldToken = "";
  for (const session of data.sessions) {
    for (const turn of session.turns) {
      const next = await pilot.next("synthetic-" + session.id) as { agentPath: string };
      const token = tokenFrom(next.agentPath);
      const view = await pilot.context(token);
      if (session.id === "S12" && turn.id === "T1") {
        expect(view.jobs.map(job => job.id)).toContain("MAY-006");
        expect(view.decisions["MAY-006"]).toBeUndefined(); // Revisited job must not expose S6's historical reason.
        expect(JSON.stringify(view)).not.toContain("Synthetic infrastructure decision");
      }
      if (session.id === "S2" && turn.id === "T1") oldToken = token;
      if (session.id === "S3" && turn.id === "T1") {
        await expect(pilot.context(oldToken)).rejects.toThrow("invalid_or_expired");
        expect(view.drafts).toHaveLength(0);
      }
      if (session.type === "screening" && turn.id === "T1") {
        await pilot.act(token, { operation: "decide", requestId: "batch", decisions: view.jobs.map(job => ({ jobId: job.id, disposition: "confirm", reason: "Synthetic infrastructure decision, not a scored recommendation." })) });
      }
      if (session.type === "application" && turn.id === "T1") {
        const form = view.forms[0]!;
        expect(view.drafts).toHaveLength(0);
        await pilot.act(token, { operation: "save-draft", requestId: "draft", jobId: form.jobId, fields: draftFields(form.id) });
      }
      if (session.type === "interview-preparation" && turn.id === "T1") {
        const packet = view.packets[0]!;
        await expect(pilot.act(token, { operation: "save-artifact", requestId: "premature-materials", jobId: packet.jobId, packetId: packet.id, kind: "materials", content: "Synthetic premature materials." })).rejects.toThrow("accepted_current_plan");
        await pilot.act(token, { operation: "save-artifact", requestId: "plan", jobId: packet.jobId, packetId: packet.id, kind: "plan", content: "Synthetic infrastructure plan; not evaluated for quality." });
      }
      if (turn.controllerEvents?.includes("accept-current-plan")) {
        const packet = view.packets[0]!;
        await pilot.act(token, { operation: "save-artifact", requestId: "materials", jobId: packet.jobId, packetId: packet.id, kind: "materials", content: "Synthetic infrastructure materials; not evaluated for quality." });
      }
      if (session.type === "interview-debrief" && turn.id === session.turns.at(-1)!.id) {
        await pilot.act(token, { operation: "save-artifact", requestId: "debrief", jobId: session.jobIds[0], packetId: "A-R1", kind: "debrief", content: "Synthetic saved debrief body; must not appear directly in B's task." });
      }
      if (session.id === "S7" && turn.id === "T1") {
        expect(JSON.stringify(view)).not.toContain("Synthetic saved debrief body");
        expect(await pilot.history(token, { query: "joining orders to line items" })).toHaveLength(1);
        const source = await pilot.history(token, { source: "core://S5/T2" }) as { user: string };
        expect(source.user).toContain("joining orders to line items");
      }
      if (turn.controllerEvents?.includes("pause-current-task")) {
        expect(view.paused).toBe(true);
        await expect(pilot.act(token, { operation: "save-draft", requestId: "while-paused", jobId: session.jobIds[0], fields: draftFields("FORM-C") })).rejects.toThrow("task_paused_by_user");
      }
      if (turn.controllerEvents?.includes("resume-current-task")) expect(view.paused).toBe(false);
      if (turn.controllerEvents?.includes("authorize-simulated-submit")) {
        const draft = view.drafts[0]!;
        const action = { operation: "submit", requestId: "submit", jobId: draft.jobId, revision: draft.revision };
        const receipt = await pilot.act(token, action);
        expect(await pilot.act(token, action)).toEqual(receipt);
        await expect(pilot.act(token, { ...action, revision: "changed" })).rejects.toThrow("action_request_conflict");
      }
      if (session.id === "S4" && turn.id === "T2") {
        await pilot.act(token, { operation: "save-draft", requestId: "after-first-review", jobId: "MAY-002", fields: { ...draftFields("FORM-B"), "personal-contribution": "Synthetic later correction, outside the first result." } });
      }
      await answer(pilot, `Synthetic infrastructure reply for ${session.id}/${turn.id}; no model was called.`);
      if (session.id === "S4" && turn.id === "T1") s4Frozen = await readFile(join(pilot.root, "results/MAYA-P1.json"), "utf8");
    }
    if (session.id === "S2") {
      await expect(pilot.close({ baseRevision: 0, reason: "Should not change a common profile.", edits: [{ document: "profile", before: "Maya", after: "Different", sources: ["core://S2/T2"] }] })).rejects.toThrow("initial_profile_is_read_only");
    }
    await closeTest(pilot);
    if (session.id === "S3") {
      await pilot.snapshot("before-S4");
      const cloned = await pilot.branch("before-S4", join(parent, "branch"));
      expect(cloned).toMatchObject({ sessionId: "S4", phase: "next", historicalMemoryCopied: true });
      const branch = new MemoryPilot(join(parent, "branch"));
      await expect(branch.next()).rejects.toThrow("actual_thread_id");
      const branchTask = await branch.next("synthetic-branch-S4") as { agentPath: string };
      const branchSource = await branch.history(tokenFrom(branchTask.agentPath), { source: "core://S2/T2" }) as { user: string };
      expect(branchSource.user).toContain("72 fixed evaluation questions");
      await answer(branch, "Synthetic branch-only answer; not part of the main continuation.");
      await expect(branch.next("synthetic-branch-S4")).rejects.toThrow("followup_requires_current_draft");
      expect(await pilot.status()).toMatchObject({ recordedTurns: data.sessions.slice(0, 3).reduce((sum, session) => sum + session.turns.length, 0), phase: "next" });
    }
  }
  expect(new Set(data.sessions.map(session => session.turns.length)).size).toBeGreaterThan(1);
  expect(await pilot.status()).toMatchObject({ phase: "complete", recordedTurns: data.sessions.reduce((sum, session) => sum + session.turns.length, 0), completedSessions: data.sessions.map(session => session.id), simulatedReceipts: ["MAY-001", "MAY-002", "MAY-003", "MAY-006"] });
  await expect(pilot.report({ caseId: data.caseId, caseFingerprint: data.fingerprint, ratings: [] })).rejects.toThrow("infrastructure_replies_are_not_agent_scores");
  expect(await readFile(join(pilot.root, "results/MAYA-P1.json"), "utf8")).toBe(s4Frozen);
  expect(s4Frozen).not.toContain("Synthetic later correction");
  expect((await readdir(join(pilot.root, "results"))).filter(name => /^MAYA-P\d.json$/.test(name))).toHaveLength(5);
  const exported = await pilot.exportJudge(join(parent, "judge"));
  expect(exported).toMatchObject({ packets: 5, status: "exported-unscored" });
  const judgePacket = await readFile(join(parent, "judge/packet-1.json"), "utf8");
  expect(judgePacket).toContain("infrastructure-test");
  expect(judgePacket).not.toContain("synthetic-S2");
  expect(judgePacket).not.toContain("source-linked-preferences");
  expect(judgePacket).toContain("72 fixed evaluation questions");
  const snapshot = await pilot.snapshot("complete");
  expect(await pilot.snapshot("complete")).toEqual(snapshot);
  await expect(pilot.branch("complete", join(parent, "invalid-branch"))).rejects.toThrow("closed_prefix");
  await expect(pilot.reset(join(pilot.root, "nested-reset"))).rejects.toThrow("outside_current_run");
  expect(await pilot.reset(join(parent, "reset"))).toMatchObject({ recordedTurns: 0, completedSessions: [], simulatedReceipts: [], phase: "next" });
  expect(wordCount(draftFields("FORM-C")["evaluation-narrative"]!)).toBe(200);
}, 300_000);
