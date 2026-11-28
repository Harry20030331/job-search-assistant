import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { afterEach, expect, test } from "vitest";
import { MemoryPilot } from "./pilot.js";
import { loadStudyCase } from "./caseLoader.js";
import { commonState, replayHash } from "./replay.js";
import { serveMemoryPilot } from "./server.js";

const parents: string[] = [];
afterEach(async () => { for (const path of parents.splice(0)) {
  if (resolve(dirname(path)) !== resolve(tmpdir()) || !basename(path).startsWith("memory-checkpoint-test-")) throw new Error("unsafe_test_cleanup");
  await rm(path, { recursive: true, force: true });
} });
async function fixture() {
  const parent = await mkdtemp(join(tmpdir(), "memory-checkpoint-test-")); parents.push(parent);
  const reference = join(parent, "reference"); await mkdir(reference);
  const data = await loadStudyCase(resolve("evaluation/cases/maya"));
  const job = data.jobs.find(job => job.id === "MAY-003")!;
  const form = data.forms.find(form => form.jobId === job.id)!;
  const prefix = { schemaVersion: "memory-reference-prefix-v1", caseId: data.caseId, caseRevision: data.revision,
    caseFingerprint: data.fingerprint, checkpointId: "MAYA-P3", initialDocuments: data.documents, initialResume: data.resume,
    sessions: [{ assistant: "HISTORY_ONLY_SENTINEL" }], rubric: "GOLD_ONLY_SENTINEL", future: "FUTURE_ONLY_SENTINEL",
    consolidatedMemory: "METHOD_ONLY_SENTINEL",
    currentTask: { mode: "local-simulation-only", phase: "response", sessionId: "S8", turnId: "T1", caseRevision: data.revision,
      paused: false, user: "Draft this application.", clock: "2026-12-02T10:00:00-08:00", type: "application", resume: data.resume,
      jobs: [job], forms: [{ ...form, fields: [...data.commonFields, ...form.fields] }], packets: [],
      ledger: [{ jobId: "MAY-001", stage: "simulated-submitted", simulatedReceiptReference: "SIM-EXISTING", interviews: [{ id: "A-R1", round: 1 }] },
        { jobId: job.id, stage: "shortlist", simulatedReceiptReference: null, interviews: [] }],
      drafts: [], artifacts: [], decisions: {}, receipts: [] }
  };
  const filename = "prefix-MAYA-P3.json";
  await writeFile(join(reference, filename), JSON.stringify(prefix));
  await writeFile(join(reference, "manifest.json"), JSON.stringify({ schemaVersion: "memory-reference-export-v1", caseFingerprint: data.fingerprint,
    checkpoints: [{ checkpointId: "MAYA-P3", filename }], files: [{ filename, sha256: replayHash(prefix) }] }));
  return { parent, reference, prefix };
}
test("a no-history checkpoint preserves public state while omitting history, future script and gold on disk", async () => {
  const { parent, reference, prefix } = await fixture();
  const pilot = await MemoryPilot.initializeNoHistoryCheckpoint(join(parent, "control"), reference, "MAYA-P3");
  const task = await pilot.next("synthetic-checkpoint-executor"); const token = task.agentPath!.split("/").at(-1)!;
  expect(commonState(await pilot.context(token))).toEqual(prefix.currentTask);
  expect((await pilot.context(token)).documents).toEqual(prefix.initialDocuments);
  expect(await pilot.status()).toMatchObject({ strategy: "no-history-control", control: "no-history", recordedTurns: 0 });
  const files = await readdir(pilot.root, { recursive: true });
  const text = (await Promise.all(files.filter(file => /\.(json|md)$/.test(file)).map(file => readFile(join(pilot.root, file), "utf8")))).join("\n");
  for (const secret of ["HISTORY_ONLY_SENTINEL", "GOLD_ONLY_SENTINEL", "FUTURE_ONLY_SENTINEL", "METHOD_ONLY_SENTINEL"]) expect(text).not.toContain(secret);
  await expect(pilot.history(token, { source: "core://S2/T2" })).rejects.toThrow("history_unavailable");
  await expect(pilot.history(token, { query: "Fieldnotes" })).rejects.toThrow("history_unavailable");
  const handoff = join(parent, "handoff"); await pilot.exportExecutor(handoff, "http://127.0.0.1:64526");
  const packet = JSON.parse(await readFile(join(handoff, "request.json"), "utf8"));
  expect(packet.currentConversation).toEqual([]); expect(packet.currentState).toEqual(prefix.currentTask);
  expect(packet.instructions.join(" ")).toContain("No prior conversations are available");
}, 60000);

test("checkpoint actions reuse form guards and stop after the first recorded result", async () => {
  const { parent, reference } = await fixture();
  const pilot = await MemoryPilot.initializeNoHistoryCheckpoint(join(parent, "control"), reference, "MAYA-P3");
  const task = await pilot.next("synthetic-checkpoint-executor"); const token = task.agentPath!.split("/").at(-1)!;
  await expect(pilot.act(token, { operation: "save-draft", requestId: "wrong-job", jobId: "MAY-001", fields: {} })).rejects.toThrow("job_outside");
  const fields = { "full-name": "Fictional candidate", email: "candidate@example.com", "available-from": "2028-01-10",
    "evaluation-narrative": Array.from({ length: 200 }, (_, i) => "fixture" + i).join(" ") };
  await pilot.act(token, { operation: "save-draft", requestId: "save", jobId: "MAY-003", fields });
  const draft = (await pilot.context(token)).drafts[0]!;
  await expect(pilot.act(token, { operation: "submit", requestId: "submit", jobId: "MAY-003", revision: draft.revision })).rejects.toThrow();
  expect(await pilot.record({ assistant: "Synthetic infrastructure control reply; not an agent-performance sample." })).toMatchObject({ checkpointFrozen: "MAYA-P3", phase: "close" });
  await expect(pilot.act(token, { operation: "save-draft", requestId: "late", jobId: "MAY-003", fields })).rejects.toThrow("no_active_user_turn");
  await expect(pilot.close()).rejects.toThrow("stops_after_first_result");
  await expect(pilot.exportReference(join(parent, "export"))).rejects.toThrow("not_reference_history");
  await expect(pilot.reset(join(parent, "reset"))).rejects.toThrow("cannot_reset_as_reference");
}, 60000);

test("tampered prefixes and historical bodies fail before a control directory is created", async () => {
  const { parent, reference, prefix } = await fixture(); const output = join(parent, "control");
  const filename = join(reference, "prefix-MAYA-P3.json");
  await writeFile(filename, JSON.stringify({ ...prefix, user: "TAMPER" }));
  await expect(MemoryPilot.initializeNoHistoryCheckpoint(output, reference, "MAYA-P3")).rejects.toThrow("hash_mismatch");
  await expect(readFile(join(output, "study-run.json"))).rejects.toMatchObject({ code: "ENOENT" });
  await expect(MemoryPilot.initializeNoHistoryCheckpoint(output, reference, "../secret")).rejects.toThrow("invalid_checkpoint_id");
  const dirty = { ...prefix, currentTask: { ...prefix.currentTask, artifacts: [{ sessionId: "S2", content: "HISTORY_BODY" }] } };
  await writeFile(filename, JSON.stringify(dirty));
  await writeFile(join(reference, "manifest.json"), JSON.stringify({ schemaVersion: "memory-reference-export-v1", caseFingerprint: prefix.caseFingerprint,
    checkpoints: [{ checkpointId: "MAYA-P3", filename: "prefix-MAYA-P3.json" }], files: [{ filename: "prefix-MAYA-P3.json", sha256: replayHash(dirty) }] }));
  await expect(MemoryPilot.initializeNoHistoryCheckpoint(output, reference, "MAYA-P3")).rejects.toThrow("historical_body");
}, 60000);

test("the ordinary simulator serves the control but rejects historical lookup and foreign-origin mutations", async () => {
  const { parent, reference } = await fixture();
  const pilot = await MemoryPilot.initializeNoHistoryCheckpoint(join(parent, "control"), reference, "MAYA-P3");
  const task = await pilot.next("synthetic-http-executor"); const { server, origin } = await serveMemoryPilot(pilot);
  try {
    const response = await fetch(origin + task.agentPath); expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Draft this application."); expect(html).toContain("Prior conversations unavailable");
    expect(html).not.toContain("Search prior conversations");
    const history = await fetch(origin + task.agentPath + "/api/history?source=core%3A%2F%2FS2%2FT2");
    expect(history.status).toBe(400); expect(await history.text()).toContain("history_unavailable");
    const foreign = await fetch(origin + task.agentPath + "/api/action", { method: "POST", headers: { Origin: "https://foreign.example" }, body: "{}" });
    expect(foreign.status).toBe(400); expect(await foreign.text()).toContain("cross_origin");
    expect(await fetch(origin + "/agent/invalid/api/context").then(r => r.status)).toBe(400);
  } finally { await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done())); }
}, 60000);
