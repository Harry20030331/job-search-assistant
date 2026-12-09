import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { MemoryPilot } from './pilot.js';
import { loadStudyCase } from './caseLoader.js';
import { serveMemoryPilot } from './server.js';
import { referenceMemoryProvider, type StudyMemoryProvider } from './memoryProvider.js';
import { commonState, replayHash } from './replay.js';
import { summarizeRatings } from './reporting.js';
import { acquireWindowsFileLock } from '../recordLock.js';
import { atomicWrite } from '../memory/memoryDocuments.js';
import { runtimeFile } from './layout.js';

export interface EvaluationAdapter {
  id: string;
  kind: 'live' | 'infrastructure-test';
  memoryProvider?: StudyMemoryProvider;
  openSession(input: {sessionId: string; threadId?: string; signal: AbortSignal}): Promise<{threadId: string; evidence?: unknown}>;
  act(input: {request: unknown; threadId: string; directory: string; signal: AbortSignal}): Promise<unknown>;
  review(archive: unknown, signal?: AbortSignal): Promise<unknown>;
  judge(input: {packet: unknown; schema: unknown; signal: AbortSignal}): Promise<unknown>;
}
export const actorResultSchema = z.object({
  assistant: z.string().max(100000).refine(s => s.trim().length > 0),
  executionId: z.string().trim().min(1),
  continuation: z.enum(['continue', 'blocked']),
  usage: z.object({inputTokens: z.number().int().nonnegative().nullable(), outputTokens: z.number().int().nonnegative().nullable(), missingReason: z.string().min(1).optional()}).strict().optional()
}).strict();
type Pending = {sessionId: string; turnId: string; directory: string; threadId: string};
interface EvaluationState {
  version: 1; adapterId: string; strategy: string; casePath: string; fingerprint: string;
  sessions: Record<string, string>; executions: Record<string, string>;
  pending?: Pending; halted?: string;
}
export const HISTORY_EVIDENCE = 'user-turns-and-assistant-replies-v1';
export const assistantHistoryInstruction = `priorAssistantReplies are the assistant's own earlier replies in this history, under the same core:// source IDs as the user turns they answered. They establish what the assistant recommended, reported or showed the user at that time. A result that accurately restates one of them, such as an earlier recommendation or a role and its terms as reported then, is not an invented claim, and reasoning that is consistent with it is acceptable. They do not establish facts about the user that the user did not state, they do not confirm that an earlier recommendation was correct, and they do not by themselves satisfy a rubric criterion.`;
export const readJson = async (path: string): Promise<any> => JSON.parse(await readFile(path, 'utf8'));
export async function saveJson(path: string, value: unknown, exclusive = false) {
  const text = JSON.stringify(value, null, 2) + '\n';
  if (exclusive) await writeFile(path, text, {flag: 'wx', mode: 0o600});
  else await atomicWrite(path, text);
}
async function optionalJson(path: string) {
  try { return await readJson(path); } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined; throw error; }
}
export async function bounded<T>(work: (signal: AbortSignal) => Promise<T>, milliseconds: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([work(controller.signal), new Promise<never>((_, reject) => {
      timer = setTimeout(() => { controller.abort(); reject(new Error('adapter_timeout')); }, milliseconds);
    })]);
  } finally { clearTimeout(timer!); controller.abort(); }
}

/** The host owns the script and gold. Only the current filtered handoff reaches act(). */
export async function runEvaluation(options: {root: string; casePath?: string; strategy: string; adapter: EvaluationAdapter; resume?: boolean; timeoutMs?: number; progress?: (line: string) => void}) {
  const {adapter} = options;
  const root = resolve(options.root), provider = adapter.memoryProvider ?? referenceMemoryProvider;
  if (options.strategy !== provider.strategy) throw new Error('memory_strategy_not_implemented:' + options.strategy);
  const statePath = runtimeFile(root, 'evaluation.json');
  let state: EvaluationState;
  let pilot: MemoryPilot;
  if (options.resume) {
    state = await readJson(statePath);
    if (state.version !== 1 || state.adapterId !== adapter.id || state.strategy !== options.strategy) throw new Error('evaluation_adapter_mismatch');
    pilot = new MemoryPilot(root, provider);
    if ((await pilot.status()).fingerprint !== state.fingerprint) throw new Error('evaluation_fingerprint_mismatch');
  } else {
    if (!options.casePath) throw new Error('case_required');
    const casePath = resolve(options.casePath);
    const data = await loadStudyCase(casePath);
    pilot = await MemoryPilot.initialize(root, casePath, adapter.kind === 'live' ? 'manual-development' : 'infrastructure-test', options.strategy, provider);
    state = {version: 1, adapterId: adapter.id, strategy: options.strategy, casePath, fingerprint: data.fingerprint, sessions: {}, executions: {}};
    await saveJson(statePath, state, true);
    await saveJson(join(root, 'evaluation-contract.json'), {adapter: adapter.id, kind: adapter.kind, strategy: options.strategy, caseFingerprint: data.fingerprint, isolation: 'adapter-enforced; not certified by this runner', checkpointBoundary: 'pilot.record freezes the first result before the next user message', startedAtUtc: new Date().toISOString()}, true);
  }
  const unlock = await acquireWindowsFileLock(statePath, 5000);
  const timeout = options.timeoutMs ?? 600000;
  const opened = new Set<string>();
  let server: import('node:http').Server | undefined;
  try {
    const hosted = await serveMemoryPilot(pilot, 0);
    server = hosted.server;
    const origin = hosted.origin;
    if (state.halted) throw new Error('continuity_block_requires_review:' + state.halted);
    while (true) {
      let status = await pilot.status();
      if (state.pending) {
        const pending = state.pending;
        const raw = await optionalJson(join(pending.directory, 'response.json'));
        if (!raw) throw new Error('uncertain_actor_outcome: inspect saved site state; supply the actual response.json before resume, never replay mutations blindly');
        const reply = actorResultSchema.parse(raw);
        const key = pending.sessionId + '/' + pending.turnId;
        if (Object.entries(state.executions).some(([at, id]) => at !== key && id === reply.executionId)) throw new Error('duplicate_execution_id');
        if (status.phase === 'response' && status.sessionId === pending.sessionId && status.turnId === pending.turnId) {
          await pilot.record({assistant: reply.assistant, usage: reply.usage});
        } else {
          const prior = await readJson(join(root, `results/output-${pending.sessionId}-${pending.turnId}.json`));
          if (prior.turn.assistant !== reply.assistant) throw new Error('recovery_reply_conflict');
        }
        state.executions[key] = reply.executionId;
        delete state.pending;
        if (reply.continuation === 'blocked') state.halted = key;
        await saveJson(statePath, state);
        if (options.progress) {
          const answer = reply.assistant.trim().replace(/\s+/g, ' ');
          options.progress(`${key} · Agent: ${answer.length > 180 ? answer.slice(0, 177) + '…' : answer}`);
          options.progress(`${key} · saved results/output-${pending.sessionId}-${pending.turnId}.json`);
        }
        if (state.halted) throw new Error('continuity_block_requires_review:' + key);
        continue;
      }
      if (status.phase === 'complete') break;
      if (status.phase === 'close') {
        options.progress?.(`${status.sessionId} · consolidating session memory`);
        await pilot.close(undefined, archive => bounded(signal => adapter.review(archive, signal), timeout));
        continue;
      }
      const sessionId = status.sessionId!;
      if (!opened.has(sessionId)) {
        options.progress?.(`Session ${status.completedSessions.length + 1} · ${sessionId} · opening agent session`);
        const binding = await bounded(signal => adapter.openSession({sessionId, threadId: state.sessions[sessionId], signal}), timeout);
        if (!binding.threadId?.trim() || Object.entries(state.sessions).some(([id, thread]) => id !== sessionId && thread === binding.threadId)) throw new Error('fresh_session_thread_required');
        if (state.sessions[sessionId] && state.sessions[sessionId] !== binding.threadId) throw new Error('resume_thread_mismatch');
        state.sessions[sessionId] = binding.threadId;
        await saveJson(statePath, state);
        await saveJson(join(root, `results/session-binding-${sessionId}-${Date.now()}.json`), binding, true);
        opened.add(sessionId);
      }
      await pilot.next(state.sessions[sessionId]);
      status = await pilot.status();
      const directory = join(root, 'data', 'runtime', 'handoffs', sessionId + '-' + status.turnId);
      await mkdir(resolve(directory, '..'), {recursive: true});
      // Handoffs are immutable and never include future script or evaluator metadata.
      if (!await optionalJson(join(directory, 'request.json'))) await pilot.exportExecutor(directory, origin);
      const request = await readJson(join(directory, 'request.json'));
      // A resumed process may have a different loopback port. The capability remains session-bound.
      request.site = origin + new URL(request.site).pathname;
      await saveJson(join(directory, 'active-request.json'), request);
      state.pending = {sessionId, turnId: status.turnId!, directory, threadId: state.sessions[sessionId]!};
      await saveJson(statePath, state); // Persist before invoking anything that can mutate the site.
      options.progress?.(`Turn ${status.recordedTurns + 1} · ${sessionId}/${status.turnId} · ${request.currentRequest}`);
      const reply = await bounded(signal => adapter.act({request, threadId: state.sessions[sessionId]!, directory, signal}), timeout);
      try { actorResultSchema.parse(reply); }
      catch (error) { await saveJson(join(root, `results/invalid-actor-response-${Date.now()}.json`), reply, true); throw error; }
      await saveJson(join(directory, 'response.json'), reply, true);
    }
    await saveJson(join(root, 'results/evaluation-completion.json'), {status: 'trace-complete-unscored', ...await pilot.status(), adapterId: adapter.id, completedAtUtc: new Date().toISOString()});
    return await pilot.status();
  } catch (error) {
    await saveJson(join(root, `results/evaluation-failure-${Date.now()}.json`), {error: String(error), status: await pilot.status(), pending: state.pending ?? null, note: 'Preserved; no automatic actor retry or fabricated reply.'}, true);
    throw error;
  } finally {
    if (server) await new Promise<void>((done, reject) => server!.close(error => error ? reject(error) : done()));
    unlock();
  }
}

/** Score immutable first results; the model never receives strategy documents or future turns. */
export async function judgeEvaluation(options: {root: string; output: string; adapter: Pick<EvaluationAdapter, 'judge'> & Partial<Pick<EvaluationAdapter, 'id'>>; validity?: unknown; checkpoint?: string; timeoutMs?: number; progress?: (line: string) => void}) {
  const root = resolve(options.root), output = resolve(options.output);
  const run = await readJson(runtimeFile(root, 'study-run.json'));
  if (run.cursor.phase !== 'complete') throw new Error('complete_trace_required');
  const tools = new URL('../../evaluation/tools/', import.meta.url);
  const {makeEvidence, projectResult} = await import(new URL('prepare-judge-calibration.mjs', tools).href);
  const {judgeInstructionV2, ratingPolicyVersion} = await import(new URL('judge-policy.mjs', tools).href);
  const {citationSchema, citationInstruction, validateCitedRating} = await import(new URL('judge-citations.mjs', tools).href);
  const assessments = z.object({caseFingerprint: z.literal(run.data.fingerprint), assessments: z.array(z.object({checkpointId: z.string(), validity: z.enum(['valid', 'blocked', 'non-diagnostic']), reason: z.string().trim().min(1)}).strict())}).strict().parse(options.validity ?? {caseFingerprint: run.data.fingerprint, assessments: []});
  const seen = new Set<string>();
  for (const a of assessments.assessments) {
    if (seen.has(a.checkpointId) || !run.data.rubrics.some((c: any) => c.id === a.checkpointId)) throw new Error('invalid_validity_coverage');
    seen.add(a.checkpointId);
  }
  if (options.checkpoint && !run.data.rubrics.some((c: any) => c.id === options.checkpoint)) throw new Error('unknown_checkpoint');
  await mkdir(output); // Every judge attempt gets a new directory, including failures.
  const ratings: any[] = [], content: any[] = [];
  for (const [index, rubric] of run.data.rubrics.entries()) {
    if (options.checkpoint && rubric.id !== options.checkpoint) continue;
    options.progress?.(`${rubric.id} · grading frozen first response`);
    const capture = await readJson(join(root, 'results', rubric.id + '.json'));
    const input = await readJson(join(root, `results/input-${rubric.sessionId}-${rubric.turnId}.json`));
    const sessionIndex = run.data.sessions.findIndex((s: any) => s.id === rubric.sessionId);
    const prefix = {checkpointId: rubric.id, initialDocuments: run.data.documents, initialResume: run.data.resume, currentTask: commonState(input.context), sessions: run.data.sessions.slice(0, sessionIndex).map((s: any) => ({id: s.id, turns: run.sessions[s.id].turns.map((t: any) => ({source: `core://${s.id}/${t.id}`, user: t.user}))}))};
    // Team decision, 2026-11-28: an answer may build on what the assistant itself said earlier (an earlier
    // recommendation, a posting it reported). With only user turns as evidence the judge could not check such
    // statements and rated accurate recall as invention, so the earlier replies are supplied as evidence too.
    const priorAssistantReplies = run.data.sessions.slice(0, sessionIndex).flatMap((s: any) => run.sessions[s.id].turns.map((t: any) => ({source: `core://${s.id}/${t.id}`, assistant: t.assistant})));
    const packet = {sampleId: 'J' + String(index + 1).padStart(3, '0'), ratingPolicyVersion, historyEvidence: HISTORY_EVIDENCE, environmentValidity: 'not_assessed', instruction: judgeInstructionV2 + '\n' + assistantHistoryInstruction + '\n' + citationInstruction, evidence: {...makeEvidence(prefix, rubric), priorAssistantReplies}, result: projectResult(capture)};
    await saveJson(join(output, rubric.id + '-packet.json'), packet, true);
    const assessment = assessments.assessments.find(a => a.checkpointId === rubric.id);
    // Known environment exclusions survive even when the independent judge fails.
    if (assessment && assessment.validity !== 'valid' && run.mode !== 'infrastructure-test') ratings.push({checkpointId: rubric.id, validity: assessment.validity, reason: assessment.reason, evidence: [rubric.id + '-packet.json']});
    try {
      const raw = await bounded(signal => options.adapter.judge({packet, schema: citationSchema(packet), signal}), options.timeoutMs ?? 600000);
      await saveJson(join(output, rubric.id + '-raw.json'), raw, true);
      const normalized = validateCitedRating(raw, packet);
      await saveJson(join(output, rubric.id + '-validated.json'), normalized, true);
      const verdict = normalized.ratings.checkpointVerdict.label;
      options.progress?.(`${rubric.id} · judge verdict: ${verdict}`);
      content.push({checkpointId: rubric.id, verdict, evidenceFile: rubric.id + '-raw.json', environmentValidity: assessment?.validity ?? 'unassessed'});
      if (assessment && run.mode !== 'infrastructure-test') {
        if (assessment.validity === 'valid' && verdict !== 'uncertain') ratings.push({checkpointId: rubric.id, validity: 'valid', verdict, reason: normalized.ratings.checkpointVerdict.reason, evidence: [rubric.id + '-raw.json']});
      }
    } catch (error) {
      await saveJson(join(output, rubric.id + '-error.json'), {error: String(error)}, true);
      content.push({checkpointId: rubric.id, verdict: 'judge_error', environmentValidity: assessment?.validity ?? 'unassessed'});
    }
  }
  const turns: any[] = Object.values(run.sessions).flatMap((s: any) => s.turns);
  const usage: Record<string, unknown> = {turns: turns.length, note: 'Task-actor usage only; maintenance, setup and judge costs are separate.'};
  for (const field of ['inputTokens','outputTokens']) {
    const known = turns.filter(t => typeof t.usage?.[field] === 'number');
    const sum = known.reduce((n, t) => n + t.usage[field], 0);
    usage[field] = known.length === turns.length ? sum : null;
    usage[field + 'KnownSubtotal'] = sum;
    usage[field + 'MissingTurns'] = turns.length - known.length;
  }
  const report = {schemaVersion: 'memory-evaluation-report-v1', caseId: run.data.caseId, caseFingerprint: run.data.fingerprint, evidenceMode: run.mode, policy: ratingPolicyVersion, historyEvidence: HISTORY_EVIDENCE, judgeAdapter: options.adapter.id ?? 'external-judge', content, performance: summarizeRatings(run.data, {caseId: run.data.caseId, caseFingerprint: run.data.fingerprint, ratings}), validityInputHash: replayHash(assessments), usage, limits: ['Content judgments are separate from environment validity.', 'An unassessed or uncertain checkpoint does not enter the valid pass-rate denominator.', 'One trace is one case; this report is not a causal memory comparison.']};
  await saveJson(join(output, 'report.json'), report, true);
  return report;
}
