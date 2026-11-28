import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { documentSchema } from "../memory/memoryDocuments.js";
import { commonState, replayHash } from "./replay.js";
import type { CaseData, StudyRun } from "./types.js";

type Prefix = { schemaVersion: string; caseId: string; caseRevision: string; caseFingerprint: string;
  checkpointId: string; initialDocuments: unknown; initialResume: string; currentTask: ReturnType<typeof commonState> };

/** Host import: serialize only public current state, never the prefix's conversations or evaluator. */
export async function loadNoHistoryCheckpoint(reference: string, checkpointId: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(checkpointId)) throw new Error("invalid_checkpoint_id");
  const manifest = JSON.parse(await readFile(join(reference, "manifest.json"), "utf8")) as {
    schemaVersion: string; caseFingerprint: string; checkpoints: { checkpointId: string; filename: string }[];
    files: { filename: string; sha256: string }[];
  };
  const filename = "prefix-" + checkpointId + ".json";
  if (manifest.schemaVersion !== "memory-reference-export-v1" ||
      !manifest.checkpoints.some(item => item.checkpointId === checkpointId && item.filename === filename)) throw new Error("checkpoint_not_in_reference");
  const prefix = JSON.parse(await readFile(join(reference, filename), "utf8")) as Prefix;
  if (manifest.files.find(item => item.filename === filename)?.sha256 !== replayHash(prefix)) throw new Error("checkpoint_prefix_hash_mismatch");
  if (prefix.schemaVersion !== "memory-reference-prefix-v1" || prefix.checkpointId !== checkpointId ||
      prefix.caseFingerprint !== manifest.caseFingerprint) throw new Error("checkpoint_prefix_identity_mismatch");
  const state = prefix.currentTask;
  if (state.turnId !== "T1" || state.phase !== "response" || !state.user || state.paused) throw new Error("active_first_turn_required");
  if (state.drafts.some(draft => draft.sessionId !== state.sessionId) || state.artifacts.some(artifact => artifact.sessionId !== state.sessionId) ||
      Object.values(state.decisions).some(decision => decision.sessionId !== state.sessionId)) throw new Error("historical_body_in_public_state");
  const jobs = state.jobs.map(job => job.id);
  if (new Set(jobs).size !== jobs.length || new Set(state.ledger.map(row => row.jobId)).size !== state.ledger.length ||
      jobs.some(id => !state.ledger.some(row => row.jobId === id))) throw new Error("invalid_checkpoint_job_scope");
  const data: CaseData = {
    caseId: prefix.caseId, revision: prefix.caseRevision, fingerprint: prefix.caseFingerprint,
    documents: documentSchema.parse(prefix.initialDocuments), resume: prefix.initialResume,
    jobs: state.jobs, forms: state.forms, commonFields: [], packets: state.packets, rubrics: [],
    sessions: [{ id: state.sessionId, clock: state.clock, type: state.type, title: "Single checkpoint diagnostic",
      jobIds: jobs, requiresCompletedSessions: [], requiresReceiptForJobs: [],
      siteBefore: { publishJobIds: jobs, releaseInterviewPacketIds: state.packets.map(packet => packet.id) },
      goal: "Record the first checkpoint result only", turns: [{ id: "T1", user: state.user }],
      stopWhen: "First result recorded", artifactPaths: [], checkpointId }]
  };
  const control: NonNullable<StudyRun["control"]> = { kind: "no-history", checkpointId,
    prefixHash: replayHash(prefix), initialLedger: state.ledger };
  return structuredClone({ data, control, drafts: Object.fromEntries(state.drafts.map(draft => [draft.jobId, draft])),
    artifacts: state.artifacts, decisions: state.decisions, receipts: Object.fromEntries(state.receipts.map(receipt => [receipt.jobId, receipt])) });
}
