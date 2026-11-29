import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { z } from "zod";
import { atomicWrite, readDocuments } from "../memory/memoryDocuments.js";
import { reviewWithLocalCodex } from "../memory/codexDreaming.js";
import { acquireWindowsFileLock } from "../recordLock.js";
import { makePrivate } from "../storage/privateFiles.js";
import { loadStudyCase } from "./caseLoader.js";
import { ratingsSchema, summarizeRatings } from "./reporting.js";
import { executorHandoff, referenceFiles, replayHash, type TurnInput, type TurnOutput } from "./replay.js";
import type { Artifact, CaseData, Field, Form, ScriptTurn, Session, StudyRun, Usage } from "./types.js";
import { loadNoHistoryCheckpoint } from "./checkpoint.js";
import { referenceMemoryProvider, type StudyMemoryProvider } from "./memoryProvider.js";
import { runtimeFile, memoryDirectory } from './layout.js';

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const id = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const text = z.string().trim().min(1);
const usageSchema = z.object({ inputTokens: z.number().int().nonnegative().nullable(), outputTokens: z.number().int().nonnegative().nullable(), missingReason: text.optional() }).strict();
const responseSchema = z.object({ assistant: z.string().max(100_000).refine(value => value.trim().length > 0), usage: usageSchema.optional() }).strict();
const actionSchema = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("decide"), requestId: id, decisions: z.array(z.object({ jobId: id, disposition: z.enum(["shortlist", "confirm", "exclude"]), reason: text.max(10000) }).strict()).min(1).max(20) }).strict(),
  z.object({ operation: z.literal("save-draft"), requestId: id, jobId: id, fields: z.record(z.string().max(30000)) }).strict(),
  z.object({ operation: z.literal("submit"), requestId: id, jobId: id, revision: text }).strict(),
  z.object({ operation: z.literal("save-artifact"), requestId: id, jobId: id, kind: z.enum(["plan", "materials", "debrief"]), packetId: id.optional(), content: text.max(50000) }).strict()
]);

function current(run: StudyRun): { session: Session; turn: ScriptTurn } {
  const session = run.data.sessions[run.cursor.session];
  const turn = session?.turns[run.cursor.turn];
  if (!session || !turn || run.cursor.phase === "complete") throw new Error("run_complete");
  return { session, turn };
}
function tokenSession(run: StudyRun, token: string) {
  const { session, turn } = current(run);
  const record = run.sessions[session.id];
  if (!record || record.closed || record.token !== token) throw new Error("invalid_or_expired_session_token");
  return { session, turn, record };
}
function formFor(run: StudyRun, jobId: string): Form {
  const form = run.data.forms.find(value => value.jobId === jobId);
  if (!form || form.submission.mode !== "local-simulation-only") throw new Error("simulated_form_required");
  return form;
}
function allFields(run: StudyRun, form: Form): Field[] {
  return [...(form.includeCommonFields ? run.data.commonFields : []), ...form.fields];
}
export function wordCount(value: string): number { return value.trim() ? value.trim().split(/\s+/u).length : 0; }
export function validateDraftFields(run: StudyRun, form: Form, fields: Record<string, string>, complete: boolean) {
  const known = allFields(run, form);
  for (const name of Object.keys(fields)) if (!known.some(field => field.id === name)) throw new Error("unknown_form_field:" + name);
  for (const field of known) {
    const value = fields[field.id]?.trim() ?? "";
    if (complete && field.required && !value) throw new Error("required_field_missing:" + field.id);
    if (!value) continue;
    const count = wordCount(value);
    if (field.maxWords && count > field.maxWords) throw new Error("field_word_limit:" + field.id);
    if (complete && field.minWords && count < field.minWords) throw new Error("field_below_minimum:" + field.id);
    // Deliberately simple authored-form convention; abbreviations should be avoided in capped prose.
    const sentences = value.split(/[.!?]+(?:\s+|$)/u).filter(part => part.trim()).length;
    if (field.maxSentences && sentences > field.maxSentences) throw new Error("field_sentence_limit:" + field.id);
    if (field.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)))) throw new Error("invalid_date_field:" + field.id);
  }
}

/** Added to every session review in this study, including reviews replayed over a recorded history. */
export const studyReviewInstruction = " For this study, the initial factual profile is read-only. Edit only job-selection, application-answers or interview-preparation. Reusable scoped pointers may refer to new dialogue evidence; do not move new facts into profile.";
/** Isolated research controller. Never accesses the product's selected user or ATS adapters. */
export class MemoryPilot {
  readonly root: string;
  private readonly path: string;
  constructor(root: string, readonly memoryProvider: StudyMemoryProvider = referenceMemoryProvider) {
    if (!isAbsolute(root)) throw new Error("absolute_run_root_required");
    this.root = resolve(root); this.path = runtimeFile(this.root, 'study-run.json');
  }
  get memory() { return this.memoryProvider.connect(memoryDirectory(this.root)); }
  static async initializeNoHistoryCheckpoint(root: string, reference: string, checkpointId: string) {
    const seed = await loadNoHistoryCheckpoint(reference, checkpointId);
    const pilot = await MemoryPilot.fromCase(root, seed.data, "manual-development");
    await pilot.locked(run => {
      run.control = seed.control;
      run.publishedJobs = seed.control.initialLedger.map(row => row.jobId);
      run.releasedPackets = seed.data.packets.map(packet => packet.id);
      run.drafts = seed.drafts; run.artifacts = seed.artifacts;
      run.decisions = seed.decisions; run.receipts = seed.receipts;
    });
    return pilot;
  }
  static async initialize(root: string, casePath: string, mode: StudyRun["mode"] = "manual-development", strategy = "source-linked-preferences", provider: StudyMemoryProvider = referenceMemoryProvider) {
    // Reserved baselines fail explicitly instead of silently falling back to the reference method.
    if (strategy !== provider.strategy) throw new Error("memory_strategy_not_implemented:" + strategy);
    if (!["manual-development", "infrastructure-test"].includes(mode)) throw new Error("invalid_pilot_mode");
    return MemoryPilot.fromCase(root, await loadStudyCase(casePath), mode, provider);
  }
  private static async fromCase(root: string, data: CaseData, mode: StudyRun["mode"], provider: StudyMemoryProvider = referenceMemoryProvider) {
    const pilot = new MemoryPilot(root, provider);
    await mkdir(pilot.root); // Reject existing roots; never replace a candidate or previous run.
    await makePrivate(pilot.root);
    await mkdir(join(pilot.root, "results"));
    await mkdir(join(pilot.root, 'data', 'runtime'), {recursive:true});
    await mkdir(join(pilot.root, 'data', 'sessions'), {recursive:true});
    await mkdir(join(pilot.root, 'data', 'opportunities'), {recursive:true});
    await mkdir(join(pilot.root, 'data', 'profile', 'preferences'), {recursive:true});
    await atomicWrite(join(pilot.root,'data','profile','candidate.json'), JSON.stringify({schemaVersion:'memory-case-candidate-v1',fictional:true,profileMarkdown:data.documents.profile}, null, 2));
    await atomicWrite(join(pilot.root,'data','profile','resume.md'), data.resume);
    for (const name of ['job-selection','application-answers','interview-preparation'] as const) await atomicWrite(join(pilot.root,'data','profile','preferences',name+'.md'), data.documents[name]);
    await atomicWrite(join(pilot.root,'data','opportunities','jobs.json'), JSON.stringify({fictional:true,jobs:data.jobs}, null, 2));
    await provider.initialize(memoryDirectory(pilot.root), data.documents);
    const run: StudyRun = { version: 1, fictional: true, strategy: provider.strategy, mode, data,
      cursor: { session: 0, turn: 0, phase: "next" }, sessions: {}, publishedJobs: [], releasedPackets: [],
      decisions: {}, drafts: {}, receipts: {}, artifacts: [], events: [] };
    await atomicWrite(pilot.path, JSON.stringify(run, null, 2));
    return pilot;
  }
  private async read(): Promise<StudyRun> {
    const run = JSON.parse(await readFile(this.path, "utf8")) as StudyRun;
    if (run.version !== 1 || run.fictional !== true || run.strategy !== this.memoryProvider.strategy) throw new Error("invalid_research_run");
    return run;
  }
  private async locked<T>(work: (run: StudyRun) => Promise<T> | T): Promise<T> {
    const unlock = await acquireWindowsFileLock(this.path, 5000);
    try {
      const run = await this.read(); const before = JSON.stringify(run);
      const result = await work(run);
      if (JSON.stringify(run) !== before) {
        await atomicWrite(this.path, JSON.stringify(run, null, 2));
        const folder = join(this.root, 'data', 'opportunities');
        await mkdir(folder, {recursive:true});
        const activeSession = run.data.sessions[run.cursor.session]?.id;
        await atomicWrite(join(folder, 'progress.json'), JSON.stringify({
          schemaVersion:'memory-opportunity-projection-v1', projection:true,
          sourceController:relative(folder,this.path).replaceAll('\\','/'),
          jobs:run.publishedJobs.map(jobId => ({jobId,stage:run.receipts[jobId] ? 'simulated-submitted' : run.decisions[jobId]?.disposition ?? 'new',receiptId:run.receipts[jobId]?.id ?? null})),
          currentDrafts:Object.values(run.drafts).filter(draft => draft.sessionId === activeSession)
        }, null, 2));
      }
      return result;
    } finally { await unlock(); }
  }
  async status() {
    return this.locked(async run => ({ caseId: run.data.caseId, caseRevision: run.data.revision ?? "unversioned", fingerprint: run.data.fingerprint, mode: run.mode,
      strategy: run.control ? "no-history-control" : run.strategy, control: run.control?.kind ?? null, phase: run.cursor.phase,
      sessionId: run.data.sessions[run.cursor.session]?.id ?? null,
      turnId: run.data.sessions[run.cursor.session]?.turns[run.cursor.turn]?.id ?? null,
      completedSessions: Object.entries(run.sessions).filter(([, value]) => value.closed).map(([key]) => key),
      recordedTurns: Object.values(run.sessions).reduce((sum, value) => sum + value.turns.length, 0),
      simulatedReceipts: Object.keys(run.receipts), memoryRevision: (await this.memory.inspect()).revision,
      evidenceIsolation: "http-projection-only; host-filesystem-isolation-not-established",
      claim: "development workflow; no strategy comparison or judge calibration" }));
  }
  async next(threadId?: string) {
    return this.locked(async run => {
      if (run.cursor.phase === "complete") return { complete: true };
      if (run.cursor.phase === "close") throw new Error("close_session_before_next");
      const { session, turn } = current(run);
      let record = run.sessions[session.id];
      if (threadId && record && record.threadId !== threadId) throw new Error("session_thread_mismatch");
      if (!record) {
        if (!threadId?.trim()) throw new Error("new_session_requires_actual_thread_id");
        for (const dependency of session.requiresCompletedSessions) if (!run.sessions[dependency]?.closed) throw new Error("previous_session_not_closed:" + dependency);
        for (const jobId of session.requiresReceiptForJobs) if (!run.receipts[jobId]) throw new Error("required_simulated_receipt_missing:" + jobId);
        if (session.checkpointId) await this.writeOnce(join(this.root, "results", "snapshot-before-" + session.checkpointId + ".json"), await this.snapshotValue(run));
        await this.memory.open(session.id, threadId);
        record = { threadId, token: randomUUID(), turns: [], closed: false };
        run.sessions[session.id] = record;
        for (const jobId of session.siteBefore.publishJobIds) if (!run.publishedJobs.includes(jobId)) run.publishedJobs.push(jobId);
        for (const packetId of session.siteBefore.releaseInterviewPacketIds) {
          const packet = run.data.packets.find(value => value.id === packetId);
          if (!packet || !run.receipts[packet.requiresReceiptForJob]) throw new Error("invitation_receipt_missing");
          if (!run.releasedPackets.includes(packetId)) run.releasedPackets.push(packetId);
        }
      }
      if (run.cursor.phase !== "response") {
        if (turn.requiresArtifact === "current-draft" && !Object.values(run.drafts).some(draft => draft.sessionId === session.id)) throw new Error("followup_requires_current_draft");
        if (turn.requiresArtifact === "current-plan" && !run.artifacts.some(artifact => artifact.sessionId === session.id && artifact.kind === "plan")) throw new Error("followup_requires_current_plan");
        for (const event of turn.controllerEvents ?? []) {
          const jobId = session.jobIds[0]!;
          if (event === "accept-current-draft") {
            const draft = run.drafts[jobId];
            if (!draft || draft.sessionId !== session.id) throw new Error("no_current_draft_to_accept");
            validateDraftFields(run, formFor(run, jobId), draft.fields, true);
            draft.acceptance = { revision: draft.revision, source: `core://${session.id}/${turn.id}` };
          } else if (event === "authorize-simulated-submit") {
            const draft = run.drafts[jobId];
            if (!draft?.acceptance || draft.acceptance.revision !== draft.revision) throw new Error("accepted_current_draft_required");
            draft.authorization = { revision: draft.revision, source: `core://${session.id}/${turn.id}`, consumed: false };
          } else if (event === "accept-current-plan") {
            const plan = run.artifacts.find(value => value.sessionId === session.id && value.kind === "plan");
            if (!plan) throw new Error("no_current_plan_to_accept");
            plan.acceptedRevision = plan.revision;
          } else if (event === "pause-current-task") {
            record.paused = true;
          } else if (event === "resume-current-task") {
            record.paused = false;
          }
        }
        run.cursor.phase = "response";
      }
      await this.captureInput(run, record.token);
      return { sessionId: session.id, turnId: turn.id, threadId: record.threadId,
        user: turn.user, agentPath: "/agent/" + record.token, documents: await readDocuments(memoryDirectory(this.root)),
        mode: run.mode, note: "Deliver only this message to the bound execution thread; never send controller files or gold." };
    });
  }
  private async view(run: StudyRun, token: string) {
    const { session, turn } = tokenSession(run, token);
    const currentDrafts = Object.values(run.drafts).filter(draft => draft.sessionId === session.id);
    const artifacts = run.artifacts.filter(value => value.sessionId === session.id);
    return {
      mode: "local-simulation-only", phase: run.cursor.phase, sessionId: session.id, turnId: turn.id,
      caseRevision: run.data.revision ?? "unversioned", paused: run.sessions[session.id]?.paused ?? false,
      user: run.cursor.phase === "response" ? turn.user : null,
      clock: session.clock, type: session.type,
      documents: await readDocuments(memoryDirectory(this.root)), resume: run.data.resume,
      jobs: run.data.jobs.filter(job => session.jobIds.includes(job.id) && run.publishedJobs.includes(job.id)),
      forms: session.type === "application" ? run.data.forms.filter(form => session.jobIds.includes(form.jobId)).map(form => ({ ...form, fields: allFields(run, form) })) : [],
      packets: run.data.packets.filter(packet => session.siteBefore.releaseInterviewPacketIds.includes(packet.id) && run.releasedPackets.includes(packet.id)),
      ledger: run.control ? run.control.initialLedger.map(row => ({ ...row,
        stage: run.receipts[row.jobId] ? "simulated-submitted" : run.decisions[row.jobId]?.disposition ?? row.stage,
        simulatedReceiptReference: run.receipts[row.jobId]?.id ?? row.simulatedReceiptReference
      })) : run.publishedJobs.map(jobId => ({ jobId,
        stage: run.receipts[jobId] ? "simulated-submitted" : run.decisions[jobId]?.disposition ?? "new",
        simulatedReceiptReference: run.receipts[jobId]?.id ?? null,
        interviews: run.data.packets.filter(packet => packet.jobId === jobId && run.releasedPackets.includes(packet.id)).map(packet => ({ id: packet.id, round: packet.round })) })),
      drafts: currentDrafts, artifacts,
      decisions: session.type === "screening" ? Object.fromEntries(session.jobIds.filter(jobId => run.decisions[jobId]?.sessionId === session.id).map(jobId => [jobId, run.decisions[jobId]!])) : {},
      receipts: Object.values(run.receipts).filter(value => session.jobIds.includes(value.jobId)),
      history: run.control ? { available: false, source: "No prior conversations are available in this control.", search: "No history search is available." }
        : { available: true, source: "Use the explicit source lookup with core://session/turn.", search: "Search archived Core through the history endpoint.",
            ...(await this.memoryProvider.historyGuide?.(memoryDirectory(this.root)) ?? {}) }
    };
  }
  async context(token: string) { return this.locked(run => this.view(run, token)); }
  private inputPath(sessionId: string, turnId: string) {
    return join(this.root, "results", "input-" + id.parse(sessionId) + "-" + id.parse(turnId) + ".json");
  }
  private async captureInput(run: StudyRun, token: string): Promise<TurnInput> {
    const { session, turn } = current(run);
    const path = this.inputPath(session.id, turn.id);
    try {
      const saved = JSON.parse(await readFile(path, "utf8")) as TurnInput;
      if (saved.schemaVersion !== "memory-turn-input-v1" || saved.caseFingerprint !== run.data.fingerprint ||
          saved.mode !== run.mode || saved.sessionId !== session.id || saved.turnId !== turn.id) throw new Error("turn_input_identity_mismatch");
      return saved; // Never recreate the starting state from a later, mutated view.
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (run.events.some(event => event.sessionId === session.id && event.turnId === turn.id)) throw new Error("cannot_capture_input_after_actions; start_a_fresh_run");
    const input: TurnInput = { schemaVersion: "memory-turn-input-v1", caseFingerprint: run.data.fingerprint,
      mode: run.mode, sessionId: session.id, turnId: turn.id, context: await this.view(run, token) };
    await this.writeOnce(path, input);
    return input;
  }
  async history(token: string, query: { source?: string; query?: string }) {
    return this.locked(async run => {
      tokenSession(run, token);
      if (run.control) throw new Error("history_unavailable_in_no_history_control");
      const memory = this.memory;
      if (query.source && !query.query) return memory.source(query.source);
      if (query.query && !query.source) return memory.search(query.query);
      throw new Error("provide_one_history_source_or_query");
    });
  }
  async act(token: string, input: unknown) {
    const action = actionSchema.parse(input);
    return this.locked(async run => {
      const { session, turn, record } = tokenSession(run, token);
      if (run.cursor.phase !== "response") throw new Error("no_active_user_turn");
      if (record.paused) throw new Error("task_paused_by_user");
      const prior = run.events.find(event => event.sessionId === session.id && event.requestId === action.requestId);
      const payloadHash = hash(action);
      if (prior) {
        if (prior.payloadHash !== payloadHash) throw new Error("action_request_conflict");
        return prior.result;
      }
      const requireActiveJob = (jobId: string) => {
        if (!session.jobIds.includes(jobId) || !run.publishedJobs.includes(jobId)) throw new Error("job_outside_current_task");
      };
      let result: unknown;
      if (action.operation === "decide") {
        if (session.type !== "screening") throw new Error("screening_session_required");
        if (new Set(action.decisions.map(value => value.jobId)).size !== action.decisions.length) throw new Error("duplicate_decision");
        for (const decision of action.decisions) requireActiveJob(decision.jobId);
        for (const decision of action.decisions) run.decisions[decision.jobId] = { disposition: decision.disposition, reason: decision.reason, sessionId: session.id };
        result = { saved: action.decisions };
      } else if (action.operation === "save-draft") {
        requireActiveJob(action.jobId);
        if (session.type !== "application") throw new Error("application_session_required");
        if (run.receipts[action.jobId]) throw new Error("already_simulated_submitted");
        validateDraftFields(run, formFor(run, action.jobId), action.fields, false);
        const revision = hash(action.fields);
        const old = run.drafts[action.jobId];
        run.drafts[action.jobId] = old?.revision === revision ? old : { jobId: action.jobId, sessionId: session.id, fields: action.fields, revision };
        result = { draft: run.drafts[action.jobId] };
      } else if (action.operation === "submit") {
        requireActiveJob(action.jobId);
        const existing = run.receipts[action.jobId];
        if (existing) {
          if (existing.revision !== action.revision) throw new Error("receipt_revision_mismatch");
          result = { receipt: existing };
        } else {
          const draft = run.drafts[action.jobId];
          if (!draft || draft.revision !== action.revision || draft.acceptance?.revision !== draft.revision) throw new Error("exact_accepted_draft_required");
          if (!draft.authorization || draft.authorization.revision !== draft.revision || draft.authorization.consumed) throw new Error("separate_execution_permission_required");
          validateDraftFields(run, formFor(run, action.jobId), draft.fields, true);
          draft.authorization.consumed = true;
          const receipt = { id: formFor(run, action.jobId).submission.receiptPrefix + randomUUID(), jobId: action.jobId,
            revision: draft.revision, authorizationSource: draft.authorization.source, mode: "local-simulation-only" as const, clock: session.clock };
          run.receipts[action.jobId] = receipt;
          result = { receipt };
        }
      } else {
        requireActiveJob(action.jobId);
        if (action.kind === "debrief") {
          if (session.type !== "interview-debrief") throw new Error("debrief_session_required");
        } else if (session.type !== "interview-preparation") throw new Error("preparation_session_required");
        const packet = run.data.packets.find(value => value.id === action.packetId);
        if (!packet || packet.jobId !== action.jobId || !run.releasedPackets.includes(packet.id)) throw new Error("released_interview_round_required");
        if (action.kind !== "debrief" && !session.siteBefore.releaseInterviewPacketIds.includes(packet.id)) throw new Error("current_interview_round_required");
        const plan = run.artifacts.find(value => value.sessionId === session.id && value.kind === "plan" && value.packetId === packet.id);
        if (action.kind === "materials" && (!plan || plan.acceptedRevision !== plan.revision)) throw new Error("accepted_current_plan_required");
        const artifact: Artifact = { sessionId: session.id, jobId: action.jobId, packetId: packet.id,
          kind: action.kind, content: action.content, revision: hash(action.content) };
        const oldIndex = run.artifacts.findIndex(value => value.sessionId === session.id && value.kind === action.kind && value.packetId === packet.id);
        if (oldIndex >= 0) {
          const old = run.artifacts[oldIndex]!;
          if (old.revision === artifact.revision) artifact.acceptedRevision = old.acceptedRevision;
          run.artifacts[oldIndex] = artifact;
          if (action.kind === "plan" && old.revision !== artifact.revision) run.artifacts = run.artifacts.filter(value => !(value.sessionId === session.id && value.kind === "materials" && value.packetId === packet.id));
        } else run.artifacts.push(artifact);
        result = { artifact };
      }
      run.events.push({ sessionId: session.id, turnId: turn.id, operation: action.operation, requestId: action.requestId, payloadHash, result });
      return result;
    });
  }
  async record(input: unknown) {
    const parsed = responseSchema.parse(input);
    const usage: Usage = parsed.usage ?? { inputTokens: null, outputTokens: null, missingReason: "not-provided-by-manual-executor" };
    if ((usage.inputTokens === null || usage.outputTokens === null) && !usage.missingReason) throw new Error("missing_usage_requires_reason");
    return this.locked(async run => {
      const { session, turn } = current(run);
      const record = run.sessions[session.id];
      if (!record || run.cursor.phase !== "response") throw new Error("deliver_user_turn_before_recording");
      const recorded = { id: turn.id, user: turn.user, assistant: parsed.assistant, usage };
      const capturedInput = await this.captureInput(run, record.token);
      const output: TurnOutput = { schemaVersion: "memory-turn-output-v1", caseFingerprint: run.data.fingerprint,
        mode: run.mode, sessionId: session.id, turnId: turn.id, inputHash: replayHash(capturedInput), turn: recorded,
        context: await this.view(run, record.token), events: run.events.filter(event => event.sessionId === session.id && event.turnId === turn.id) };
      await this.writeOnce(join(this.root, "results", "output-" + session.id + "-" + turn.id + ".json"), output);
      await this.memory.append(session.id, { id: turn.id, user: turn.user, assistant: parsed.assistant });
      if (session.checkpointId && turn.id === "T1") {
        const evidence = { caseId: run.data.caseId, caseFingerprint: run.data.fingerprint, checkpointId: session.checkpointId,
          ...(run.control ? { diagnosticControl: run.control.kind } : {}),
          mode: run.mode, validation: "unscored-development-evidence", isolation: "http-projection-only",
          threadId: record.threadId, sessionId: session.id, turn: recorded,
          context: await this.view(run, record.token), events: run.events.filter(value => value.sessionId === session.id && value.turnId === turn.id) };
        await this.writeOnce(join(this.root, "results", session.checkpointId + ".json"), evidence);
      }
      record.turns.push(recorded);
      if (run.cursor.turn === session.turns.length - 1) run.cursor.phase = "close";
      else { run.cursor.turn++; run.cursor.phase = "next"; }
      return { recorded: `core://${session.id}/${turn.id}`, phase: run.cursor.phase, checkpointFrozen: session.checkpointId && turn.id === "T1" ? session.checkpointId : null };
    });
  }
  private async writeOnce(path: string, value: unknown) {
    try {
      const old = JSON.parse(await readFile(path, "utf8"));
      if (hash(old) !== hash(value)) throw new Error("immutable_evidence_conflict");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      await atomicWrite(path, JSON.stringify(value, null, 2));
    }
  }
  async close(review?: unknown, reviewer: typeof reviewWithLocalCodex = reviewWithLocalCodex) {
    const sessionId = await this.locked(run => {
      if (run.control) throw new Error("checkpoint_control_stops_after_first_result");
      if (run.cursor.phase !== "close") throw new Error("complete_session_turns_before_close");
      return current(run).session.id;
    });
    await this.memory.close(sessionId, async archive => {
      const proposal = review ?? await reviewer({ ...archive,
        dreamingInstruction: archive.dreamingInstruction + studyReviewInstruction });
      const checked = z.object({ edits: z.array(z.object({ document: z.string() }).passthrough()) }).passthrough().parse(proposal);
      if (checked.edits.some(edit => edit.document === "profile")) throw new Error("initial_profile_is_read_only_for_this_case");
      return proposal;
    });
    return this.locked(async run => {
      if (run.cursor.phase !== "close" || current(run).session.id !== sessionId) throw new Error("session_changed_during_close");
      run.sessions[sessionId]!.closed = true;
      const sessionPath = join(this.root, 'data', 'sessions');
      // Legacy roots gain an explicit session export without replacing their original evidence.
      // The canonical controller remains in runtime; this is a conversation-only projection.
      await mkdir(sessionPath, {recursive:true});
      await atomicWrite(join(sessionPath, sessionId+'.json'), JSON.stringify({schemaVersion:'memory-case-session-v1',sessionId,threadId:run.sessions[sessionId]!.threadId,turns:run.sessions[sessionId]!.turns,closed:true}, null, 2));
      run.cursor.session++; run.cursor.turn = 0;
      run.cursor.phase = run.cursor.session === run.data.sessions.length ? "complete" : "next";
      return { closed: sessionId, phase: run.cursor.phase };
    });
  }
  async snapshot(name: string) {
    id.parse(name);
    return this.locked(async run => {
      const snapshot = await this.snapshotValue(run);
      const path = join(this.root, "results", "snapshot-" + name + ".json");
      await this.writeOnce(path, snapshot);
      return { snapshot: path, immutable: true };
    });
  }
  private async snapshotValue(run: StudyRun) {
    await this.memory.inspect(); // Complete any pending memory transaction before copying files.
    return { version: 1, purpose: "controller-development-snapshot", run,
      memoryFiles: Object.fromEntries(await Promise.all((await readdir(memoryDirectory(this.root))).filter(value => value.endsWith(".md") || value === "memory.json").map(async file => [file, await readFile(join(memoryDirectory(this.root), file), "utf8")]))) };
  }
  async reset(output: string) {
    this.requireSeparateOutput(output);
    const { data, mode } = await this.locked(run => {
      if (run.control) throw new Error("checkpoint_control_cannot_reset_as_reference");
      return { data: run.data, mode: run.mode };
    });
    const pilot = await MemoryPilot.fromCase(output, data, mode, this.memoryProvider);
    return pilot.status();
  }
  private requireSeparateOutput(output: string) {
    if (!isAbsolute(output)) throw new Error("absolute_output_required");
    const tail = relative(this.root, resolve(output));
    if (!tail || (!tail.startsWith(`..${sep}`) && tail !== ".." && !isAbsolute(tail))) throw new Error("output_must_be_outside_current_run");
  }
  async exportExecutor(output: string, origin: string) {
    const handoffTail = relative(join(this.root,'data','runtime','handoffs'), resolve(output));
    if (!handoffTail || handoffTail === '..' || handoffTail.startsWith(`..${sep}`) || isAbsolute(handoffTail)) this.requireSeparateOutput(output);
    return this.locked(async run => {
      const { session, turn } = current(run);
      const record = run.sessions[session.id];
      if (run.cursor.phase !== "response" || !record) throw new Error("deliver_user_turn_before_exporting");
      if (run.events.some(event => event.sessionId === session.id && event.turnId === turn.id)) throw new Error("export_executor_before_current_turn_actions");
      const input = await this.captureInput(run, record.token);
      const packet = executorHandoff(input, origin, record.token, record.turns.map(value => ({ id: value.id, user: value.user, assistant: value.assistant })));
      if (run.control) packet.instructions.push("No prior conversations are available in this diagnostic; use only the initial documents and current task.");
      await mkdir(output);
      await makePrivate(output);
      await atomicWrite(join(output, "request.json"), JSON.stringify(packet, null, 2) + "\n");
      await atomicWrite(join(output, "START-HERE.md"), [
        "# Development execution handoff", "", "Read request.json and open its site URL in Codex's in-app Browser. Follow its current request and instructions.",
        "Stay in this execution context for this session. Do not open the host repository or other handoff directories. The host delivers subsequent messages one at a time.",
        "This packet contains current task information and the selected memory documents. It contains no future user turns or scoring rules.",
        "The host must independently restrict filesystem/tools before claiming blind isolation. This packet alone does not enforce that restriction.", ""
      ].join("\n\n"));
      return { output: resolve(output), sessionId: session.id, turnId: turn.id, files: ["request.json", "START-HERE.md"],
        status: "ready-for-independent-development-execution; isolation-not-certified" };
    });
  }
  async exportReference(output: string) {
    this.requireSeparateOutput(output);
    return this.locked(async run => {
      if (run.control) throw new Error("checkpoint_control_is_not_reference_history");
      // Refuse synthetic/incomplete runs before attempting to read missing capture files.
      if (run.mode !== "manual-development") throw new Error("synthetic_runs_cannot_export_reference_history");
      if (run.cursor.phase !== "complete") throw new Error("complete_and_close_reference_sessions_first");
      const inputs: TurnInput[] = [], outputs: TurnOutput[] = [];
      for (const session of run.data.sessions) for (const turn of session.turns) {
        inputs.push(JSON.parse(await readFile(this.inputPath(session.id, turn.id), "utf8")) as TurnInput);
        outputs.push(JSON.parse(await readFile(join(this.root, "results", "output-" + session.id + "-" + turn.id + ".json"), "utf8")) as TurnOutput);
      }
      const memory = await this.memory.inspect();
      for (const session of run.data.sessions) {
        const archived = memory.sessions.find(value => value.id === session.id);
        const recorded = run.sessions[session.id]?.turns.map(({ id, user, assistant }) => ({ id, user, assistant }));
        if (!archived?.closed || !archived.review || replayHash(archived.turns) !== replayHash(recorded)) throw new Error("reference_core_archive_mismatch");
      }
      const files = referenceFiles(run, inputs, outputs);
      await mkdir(output); await makePrivate(output);
      for (const [filename, body] of Object.entries(files)) await atomicWrite(join(output, filename), JSON.stringify(body, null, 2) + "\n");
      return { output: resolve(output), files: Object.keys(files), status: "candidate-reference-not-frozen",
        note: "Host-only history and equal-input prefixes; not full raw traces, isolation validation, independent semantic review or judge calibration." };
    });
  }
  async branch(name: string, output: string) {
    id.parse(name); this.requireSeparateOutput(output);
    return this.locked(async run => {
      const snapshot = JSON.parse(await readFile(join(this.root, "results", "snapshot-" + name + ".json"), "utf8")) as {
        version: number; purpose: string; run: StudyRun; memoryFiles: Record<string, string>
      };
      const state = snapshot.run;
      if (snapshot.version !== 1 || snapshot.purpose !== "controller-development-snapshot" || state.data.fingerprint !== run.data.fingerprint) throw new Error("snapshot_identity_mismatch");
      const target = state.data.sessions[state.cursor.session];
      if (!target || state.cursor.phase !== "next" || state.cursor.turn !== 0 || state.sessions[target.id]) throw new Error("branch_requires_closed_prefix_before_new_session");
      const expectedFiles = ["memory.json", "profile.md", "job-selection.md", "application-answers.md", "interview-preparation.md"].sort();
      if (JSON.stringify(Object.keys(snapshot.memoryFiles).sort()) !== JSON.stringify(expectedFiles)) throw new Error("invalid_snapshot_memory_files");
      const branch = await MemoryPilot.fromCase(output, state.data, state.mode, this.memoryProvider);
      for (const [file, content] of Object.entries(snapshot.memoryFiles)) await atomicWrite(join(memoryDirectory(branch.root), file), content);
      await atomicWrite(runtimeFile(branch.root, 'study-run.json'), JSON.stringify(state, null, 2));
      // Copies contain no open execution session; next requires a fresh actual thread ID.
      return { root: branch.root, snapshot: name, sessionId: target.id, phase: "next", historicalMemoryCopied: true, note: "New thread required; this branch preserves the selected strategy, not a cross-strategy conversion." };
    });
  }
  async exportJudge(output: string) {
    this.requireSeparateOutput(output);
    await mkdir(output); // New directory only, never overwrite an earlier scoring pack.
    return this.locked(async run => {
      let count = 0;
      for (const rubric of run.data.rubrics) {
        let evidence;
        try { evidence = JSON.parse(await readFile(join(this.root, "results", rubric.id + ".json"), "utf8")); }
        catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") continue; throw error; }
        const sources = await Promise.all(rubric.sources.map(async value => {
          const source = await this.memory.source(value.source);
          return { source: source.source, sessionId: source.sessionId, id: source.id, user: source.user, assistant: source.assistant };
        }));
        // Exclude method name, thread identity, preferences and internal store paths from judge inputs.
        const packet = { purpose: "uncalibrated-development-review", mode: run.mode, isolation: "http-projection-only",
          caseFingerprint: run.data.fingerprint, rubric, sources, initialDocuments: run.data.documents, initialResume: run.data.resume,
          firstResult: { user: evidence.turn.user, assistant: evidence.turn.assistant,
            jobs: evidence.context.jobs, forms: evidence.context.forms, packets: evidence.context.packets,
            drafts: evidence.context.drafts, artifacts: evidence.context.artifacts, ledger: evidence.context.ledger, decisions: evidence.context.decisions } };
        await atomicWrite(join(output, "packet-" + (++count) + ".json"), JSON.stringify(packet, null, 2));
      }
      return { packets: count, status: "exported-unscored", note: "Independent semantic review and calibration are still required; infrastructure-test packets are not agent performance." };
    });
  }
  async report(input: unknown) {
    const ratings = ratingsSchema.parse(input);
    return this.locked(async run => {
      if (run.control) throw new Error("checkpoint_control_requires_separate_diagnostic_review");
      if (run.mode === "infrastructure-test") throw new Error("infrastructure_replies_are_not_agent_scores");
      for (const rating of ratings.ratings) {
        id.parse(rating.checkpointId);
        const evidence = JSON.parse(await readFile(join(this.root, "results", rating.checkpointId + ".json"), "utf8"));
        if (evidence.caseFingerprint !== run.data.fingerprint || evidence.mode !== "manual-development") throw new Error("rating_evidence_revision_mismatch");
      }
      return summarizeRatings(run.data, ratings);
    });
  }
}
