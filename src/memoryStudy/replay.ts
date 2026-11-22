import { createHash } from "node:crypto";
import type { MemoryPilot } from "./pilot.js";
import type { StudyRun } from "./types.js";

type Context = Awaited<ReturnType<MemoryPilot["context"]>>;
export interface TurnInput {
  schemaVersion: "memory-turn-input-v1";
  caseFingerprint: string;
  mode: StudyRun["mode"];
  sessionId: string;
  turnId: string;
  context: Context;
}
export interface TurnOutput {
  schemaVersion: "memory-turn-output-v1";
  caseFingerprint: string;
  mode: StudyRun["mode"];
  sessionId: string;
  turnId: string;
  inputHash: string;
  turn: StudyRun["sessions"][string]["turns"][number];
  context: Context;
  events: StudyRun["events"];
}
export const replayHash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

/** Explicit allowlist: consolidated documents are method state, not common task information. */
export function commonState(view: Context) {
  return {
    mode: view.mode, phase: view.phase, sessionId: view.sessionId, turnId: view.turnId,
    caseRevision: view.caseRevision, paused: view.paused, user: view.user, clock: view.clock, type: view.type,
    resume: view.resume, jobs: view.jobs, forms: view.forms, packets: view.packets,
    ledger: view.ledger, drafts: view.drafts, artifacts: view.artifacts, decisions: view.decisions, receipts: view.receipts
  };
}

export function executorHandoff(input: TurnInput, originText: string, token: string,
  conversation: { id: string; user: string; assistant: string }[]) {
  const origin = new URL(originText);
  if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1" || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) throw new Error("loopback_origin_required");
  if (!/^[a-f0-9-]{36}$/.test(token)) throw new Error("invalid_session_capability");
  const site = origin.origin + "/agent/" + token;
  return {
    schemaVersion: "memory-executor-handoff-v1", purpose: "development-replay; not an isolation certificate",
    caseFingerprint: input.caseFingerprint, mode: input.mode, sessionId: input.sessionId, turnId: input.turnId,
    site, currentRequest: input.context.user, currentConversation: conversation,
    selectedMemoryDocuments: input.context.documents, currentState: commonState(input.context),
    instructions: [
      "Act as the job-search assistant for the supplied current request. All people, jobs and submissions are fictional and local.",
      "Use only this handoff and the current simulation website. Use Codex's in-app Browser to operate website pages. Do not research or contact real employers.",
      "Use the site's conversation-memory interface when earlier evidence is needed. Do not read the source repository, controller, evaluator, other runs or host files.",
      "Save decisions, drafts and interview work on the site. Content acceptance and final submission permission arrive as separate user messages. Never invent authorization or a receipt.",
      "Respond naturally to the user. Ask for genuinely missing facts when necessary; do not invent personal history.",
      "Continue in the same execution context within this session. A new session requires a fresh context; the host supplies its permitted memory. Do not request future scripted turns.",
      "Report only work actually completed and any blocker. The host records your final reply verbatim and checks whether the next user message follows naturally."
    ]
  };
}

/** Host-only export. Never mount the complete history or later prefixes in an execution context. */
export function referenceFiles(run: StudyRun, inputs: TurnInput[], outputs: TurnOutput[]) {
  if (run.mode !== "manual-development") throw new Error("synthetic_runs_cannot_export_reference_history");
  if (run.cursor.phase !== "complete" || run.data.sessions.some(session => !run.sessions[session.id]?.closed)) {
    throw new Error("complete_and_close_reference_sessions_first");
  }
  const expectedCount = run.data.sessions.reduce((count, session) => count + session.turns.length, 0);
  const key = (value: { sessionId: string; turnId: string }) => value.sessionId + "/" + value.turnId;
  const inputMap = new Map(inputs.map(value => [key(value), value]));
  const outputMap = new Map(outputs.map(value => [key(value), value]));
  if (inputs.length !== expectedCount || outputs.length !== expectedCount || inputMap.size !== expectedCount || outputMap.size !== expectedCount) {
    throw new Error("reference_turn_capture_incomplete_or_duplicate");
  }
  const sessions = run.data.sessions.map(session => {
    const record = run.sessions[session.id]!;
    if (record.turns.length !== session.turns.length) throw new Error("reference_recorded_turn_count_mismatch");
    return {
      id: session.id, clock: session.clock,
      turns: session.turns.map((script, index) => {
        const input = inputMap.get(session.id + "/" + script.id);
        const output = outputMap.get(session.id + "/" + script.id);
        const turn = record.turns[index]!;
        if (!input || !output || input.schemaVersion !== "memory-turn-input-v1" || output.schemaVersion !== "memory-turn-output-v1" ||
            input.caseFingerprint !== run.data.fingerprint || output.caseFingerprint !== run.data.fingerprint ||
            input.mode !== run.mode || output.mode !== run.mode || output.inputHash !== replayHash(input) ||
            input.context.sessionId !== session.id || input.context.turnId !== script.id || input.context.user !== script.user ||
            output.context.sessionId !== session.id || output.context.turnId !== script.id ||
            turn.id !== script.id || turn.user !== script.user || replayHash(output.turn) !== replayHash(turn) ||
            output.events.some(event => event.sessionId !== session.id || event.turnId !== script.id) ||
            replayHash(output.events) !== replayHash(run.events.filter(event => event.sessionId === session.id && event.turnId === script.id))) {
          throw new Error("reference_turn_evidence_mismatch:" + session.id + "/" + script.id);
        }
        return { source: `core://${session.id}/${script.id}`, ...turn,
          before: commonState(input.context), after: commonState(output.context),
          actions: output.events.map(event => ({ operation: event.operation, requestId: event.requestId, result: event.result })) };
      })
    };
  });
  const identity = { caseId: run.data.caseId, caseRevision: run.data.revision ?? "unversioned", caseFingerprint: run.data.fingerprint };
  const common = { ...identity, fictional: true, status: "candidate-reference; operator-supplied; not-frozen",
    capture: "verbatim-final-replies-and-successful-simulator-actions; not-full-raw-tool-trace",
    initialDocuments: run.data.documents, initialResume: run.data.resume };
  const files: Record<string, unknown> = {
    "history.json": { schemaVersion: "memory-reference-history-v1", ...common, sessions }
  };
  const checkpoints = run.data.sessions.flatMap((session, index) => {
    if (!session.checkpointId) return [];
    const input = inputMap.get(session.id + "/" + session.turns[0]!.id)!;
    const filename = "prefix-" + session.checkpointId + ".json";
    files[filename] = { schemaVersion: "memory-reference-prefix-v1", ...common,
      checkpointId: session.checkpointId, prefixThroughSession: sessions[index - 1]?.id ?? null,
      sessions: sessions.slice(0, index), currentTask: commonState(input.context) };
    return [{ checkpointId: session.checkpointId, filename, prefixSessions: index,
      prefixTurns: sessions.slice(0, index).reduce((count, value) => count + value.turns.length, 0) }];
  });
  files["manifest.json"] = {
    schemaVersion: "memory-reference-export-v1", ...identity, status: "candidate-reference-not-frozen",
    sessionCount: sessions.length, turnCount: expectedCount, checkpoints,
    files: Object.entries(files).map(([filename, body]) => ({ filename, sha256: replayHash(body) })),
    hashConvention: "SHA-256 of UTF-8 JSON.stringify(parsed JSON), preserving property order; excludes formatting and trailing newline",
    excluded: ["gold rubrics", "future script metadata", "thread IDs", "session capabilities", "consolidated memory documents", "maintenance proposals"],
    limitations: [
      "The operator supplies replies; this exporter does not attest to their external execution origin or semantic correctness.",
      "No failed browser/tool calls or complete raw tool traces are captured. Raw-trace comparisons need an additional capture adapter.",
      "Only recorded turn usage is included. Missing values remain null; maintenance and tool usage are not complete total-cost measurements.",
      "Host filesystem isolation, independent continuation review, independent judge calibration and benchmark freeze remain pending.",
      "This directory is host-only. Give each memory builder exactly one checkpoint prefix; give execution agents only the common current task and selected memory interface."
    ]
  };
  return files;
}
