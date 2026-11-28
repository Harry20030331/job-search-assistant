import { resolve } from "node:path";
import { expect, test } from "vitest";
import { loadStudyCase } from "./caseLoader.js";
import { executorHandoff, referenceFiles, replayHash, type TurnInput, type TurnOutput } from "./replay.js";
import type { StudyRun } from "./types.js";

async function control() {
  const original = await loadStudyCase(resolve("evaluation/cases/maya"));
  // Deliberately tiny synthetic control, never a real reference run or a performance sample.
  const data = { ...original, sessions: original.sessions.slice(0, 2).map((session, index) => ({
    ...session, turns: session.turns.slice(0, 2), checkpointId: index === 1 ? "CONTROL-P1" : undefined
  })) };
  const run: StudyRun = { version: 1, fictional: true, strategy: "source-linked-preferences", mode: "manual-development", data,
    cursor: { session: 2, turn: 0, phase: "complete" }, sessions: {}, publishedJobs: [], releasedPackets: [],
    decisions: {}, drafts: {}, receipts: {}, artifacts: [], events: [] };
  const inputs: TurnInput[] = [], outputs: TurnOutput[] = [];
  for (const session of data.sessions) {
    const turns = session.turns.map(turn => ({ id: turn.id, user: turn.user,
      assistant: "  Synthetic control reply.\n\nNo model was called.\n", usage: { inputTokens: null, outputTokens: null, missingReason: "test fixture" } }));
    run.sessions[session.id] = { threadId: "private-thread-sentinel-" + session.id, token: "private-token-sentinel", turns, closed: true };
    for (const turn of turns) {
      const input: TurnInput = { schemaVersion: "memory-turn-input-v1", caseFingerprint: data.fingerprint, mode: run.mode,
        sessionId: session.id, turnId: turn.id, context: {
          mode: "local-simulation-only", phase: "response", sessionId: session.id, turnId: turn.id,
          caseRevision: data.revision ?? "unversioned", paused: false, user: turn.user, clock: session.clock, type: session.type,
          documents: { ...data.documents, "job-selection": "PRIVATE-CONSOLIDATED-MEMORY-SENTINEL" }, resume: data.resume,
          jobs: data.jobs.filter(job => session.jobIds.includes(job.id)), forms: [], packets: [], ledger: [], drafts: [], artifacts: [], decisions: {}, receipts: [],
          history: { available: true, source: "lookup", search: "lookup" }
        } };
      inputs.push(input);
      outputs.push({ schemaVersion: "memory-turn-output-v1", caseFingerprint: data.fingerprint, mode: run.mode,
        sessionId: session.id, turnId: turn.id, inputHash: replayHash(input), turn, context: input.context, events: [] });
    }
  }
  return { run, inputs, outputs };
}

test("reference prefixes contain identical original evidence without future turns, gold or consolidated method state", async () => {
  const { run, inputs, outputs } = await control();
  const files = referenceFiles(run, inputs, outputs);
  const prefix = files["prefix-CONTROL-P1.json"] as { sessions: { id: string }[]; currentTask: { sessionId: string } };
  expect(prefix.sessions.map(session => session.id)).toEqual(["S1"]);
  expect(prefix.currentTask.sessionId).toBe("S2");
  const serializedPrefix = JSON.stringify(prefix);
  expect(serializedPrefix).not.toContain("72 fixed evaluation questions"); // S2/T2 has not occurred at this input.
  const history = JSON.stringify(files["history.json"]);
  expect(history).toContain("72 fixed evaluation questions");
  expect(history).toContain("core://S2/T2");
  expect(history).toContain("Synthetic control reply.");
  const all = JSON.stringify(files);
  expect(all).not.toContain("PRIVATE-CONSOLIDATED-MEMORY-SENTINEL");
  expect(all).not.toContain("private-thread-sentinel");
  expect(all).not.toContain("private-token-sentinel");
  expect(all).not.toContain("passCriteria");
  expect(all).not.toContain("controllerEvents");
  expect(all).not.toContain("source-linked-preferences");
  const manifest = files["manifest.json"] as { turnCount: number; files: { filename: string; sha256: string }[] };
  expect(manifest.turnCount).toBe(4);
  for (const entry of manifest.files) expect(replayHash(files[entry.filename])).toBe(entry.sha256);
});

test("reference export rejects synthetic runs, incomplete history, changed input and mismatched captured replies", async () => {
  const { run, inputs, outputs } = await control();
  expect(() => referenceFiles({ ...run, mode: "infrastructure-test" }, inputs, outputs)).toThrow("synthetic_runs");
  expect(() => referenceFiles({ ...run, cursor: { session: 1, turn: 0, phase: "next" } }, inputs, outputs)).toThrow("complete_and_close");
  expect(() => referenceFiles(run, inputs.slice(1), outputs)).toThrow("incomplete_or_duplicate");
  expect(() => referenceFiles(run, [inputs[0]!, inputs[0]!, ...inputs.slice(2)], outputs)).toThrow("incomplete_or_duplicate");
  const changedInput = structuredClone(inputs);
  changedInput[0]!.context.user = "Changed after the actor saw it.";
  expect(() => referenceFiles(run, changedInput, outputs)).toThrow("evidence_mismatch");
  const changedOutput = structuredClone(outputs);
  changedOutput[0]!.turn.assistant = "Silently repaired answer.";
  expect(() => referenceFiles(run, inputs, changedOutput)).toThrow("evidence_mismatch");
});

test("executor handoff carries only the current task, same-session dialogue and selected memory", async () => {
  const { inputs } = await control();
  const token = "12345678-1234-1234-1234-123456789abc";
  const packet = executorHandoff(inputs[0]!, "http://127.0.0.1:64524", token, []);
  expect(packet.site).toBe("http://127.0.0.1:64524/agent/" + token);
  expect(packet.currentConversation).toEqual([]);
  expect(packet.selectedMemoryDocuments["job-selection"]).toBe("PRIVATE-CONSOLIDATED-MEMORY-SENTINEL");
  const text = JSON.stringify(packet);
  expect(text).not.toContain("MAYA-P1");
  expect(text).not.toContain("72 fixed evaluation questions");
  expect(text).not.toContain("Hearth Grove");
  for (const origin of ["https://example.com", "http://127.0.0.1:64524/extra", "http://user@127.0.0.1", "http://127.0.0.1/?secret=x"]) {
    expect(() => executorHandoff(inputs[0]!, origin, token, [])).toThrow("loopback_origin");
  }
});
