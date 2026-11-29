import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import { atomicWrite } from '../memory/memoryDocuments.js';
import { SourceLinkedSessionMemory } from '../memory/sessionMemory.js';
import { BaselineMemory, baselineMemoryProvider, isBaselineStrategy } from './baselineProviders.js';
import { HISTORY_EVIDENCE, judgeEvaluation, readJson, runEvaluation, saveJson, type EvaluationAdapter } from './evaluator.js';
import { ACTOR_BRIEF_VERSION } from './codexDispatcher.js';
import { memoryDirectory, runtimeFile } from './layout.js';
import { setModelUsageLog } from './localJudge.js';
import { referenceMemoryProvider } from './memoryProvider.js';
import { MemoryPilot, studyReviewInstruction } from './pilot.js';
import type { StudyRun } from './types.js';
import { STRATEGY_ORDER, STRATEGY_SHORT } from './comparisonReport.js';

/**
 * Checkpoint-only comparison (midway report, section 3.4). One finished trace is the shared history.
 * For each checkpoint, a strategy's memory is built from the sessions recorded before it, the site is
 * restored to the state it had when that session opened, and only the checkpoint's first message is run.
 * Every strategy therefore sees the same earlier conversation word for word; only its memory differs.
 */
/**
 * What a comparison was run under. Protocol 1 (absent from older summaries): original brief, judge sees user turns only.
 * Protocol 2: brief names the history lookup and requires source attribution; judge also sees earlier assistant replies.
 */
export const PROTOCOL = { version: 2, actorBrief: ACTOR_BRIEF_VERSION, judgeHistoryEvidence: HISTORY_EVIDENCE };
const MEMORY_FILES = ['memory.json', 'profile.md', 'job-selection.md', 'application-answers.md', 'interview-preparation.md'];
const providerFor = (strategy: string) => isBaselineStrategy(strategy) ? baselineMemoryProvider(strategy)
  : strategy === referenceMemoryProvider.strategy ? referenceMemoryProvider : (() => { throw new Error('memory_strategy_not_implemented:' + strategy); })();
const copyMemory = async (from: string, to: string) => { await mkdir(to, { recursive: true }); for (const file of MEMORY_FILES) await copyFile(join(from, file), join(to, file)); };

/** Replay recorded sessions into a fresh memory of the target strategy, keeping a copy at each checkpoint boundary. */
async function rebuildMemory(reference: StudyRun, referenceRoot: string, strategy: string, work: string, adapter: EvaluationAdapter, stops: { id: string; index: number }[]) {
  const live = join(work, 'live');
  await mkdir(work);
  const memory = isBaselineStrategy(strategy)
    ? (await BaselineMemory.initialize(strategy, live, reference.data.documents), new BaselineMemory(strategy, live, referenceRoot))
    : await SourceLinkedSessionMemory.initialize(live, reference.data.documents);
  const ready: Record<string, string> = {};
  for (const [index, session] of reference.data.sessions.entries()) {
    for (const stop of stops.filter(value => value.index === index)) { ready[stop.id] = join(work, 'at-' + stop.id); await copyMemory(live, ready[stop.id]!); }
    if (index >= Math.max(...stops.map(stop => stop.index))) break;
    const recorded = reference.sessions[session.id];
    if (!recorded?.closed || recorded.turns.length !== session.turns.length) throw new Error('reference_session_not_finished:' + session.id);
    await memory.open(session.id, recorded.threadId);
    for (const turn of recorded.turns) await memory.append(session.id, { id: turn.id, user: turn.user, assistant: turn.assistant });
    if (memory instanceof BaselineMemory) await memory.close(session.id, archive => adapter.review(archive));
    else await memory.close(session.id, async archive => {
      // The same study rule the live controller applies when a session closes.
      const proposal = await adapter.review({ ...archive, dreamingInstruction: archive.dreamingInstruction + studyReviewInstruction });
      const checked = z.object({ edits: z.array(z.object({ document: z.string() }).passthrough()) }).passthrough().parse(proposal);
      if (checked.edits.some(edit => edit.document === 'profile')) throw new Error('initial_profile_is_read_only_for_this_case');
      return proposal;
    });
  }
  return ready;
}

export async function seedCheckpoints(options: { reference: string; strategy: string; output: string; adapter: EvaluationAdapter; only?: string }) {
  const referenceRoot = resolve(options.reference), output = resolve(options.output);
  const reference = await readJson(runtimeFile(referenceRoot, 'study-run.json')) as StudyRun;
  if (reference.control || reference.mode !== 'manual-development') throw new Error('live_reference_run_required');
  const target = providerFor(options.strategy);
  const recorded = new Set((await readdir(join(referenceRoot, 'results'))).filter(name => name.startsWith('snapshot-before-')).map(name => name.slice(16, -5)));
  const planned = reference.data.sessions.flatMap((session, index) => session.checkpointId ? [{ id: session.checkpointId, index }] : []);
  const stops = planned.filter(stop => recorded.has(stop.id) && (!options.only || stop.id === options.only));
  if (!stops.length) throw new Error('no_recorded_checkpoint_in_reference');
  await mkdir(output); // New directory only; an earlier comparison is never overwritten.
  const sameStrategy = reference.strategy === options.strategy;
  setModelUsageLog(join(output, 'memory-build-usage.jsonl'));
  const rebuilt = sameStrategy ? {} : await rebuildMemory(reference, referenceRoot, options.strategy, join(output, 'memory-build'), options.adapter, stops);
  const referencePilot = new MemoryPilot(referenceRoot, providerFor(reference.strategy));
  const seeds = [];
  for (const stop of stops) {
    const root = join(output, stop.id);
    await referencePilot.branch('before-' + stop.id, root); // Site state exactly as it was when the checkpoint session opened.
    if (!sameStrategy) await copyMemory(rebuilt[stop.id]!, memoryDirectory(root));
    const run = await readJson(runtimeFile(root, 'study-run.json')) as StudyRun;
    const session = run.data.sessions[stop.index]!;
    // Only the first message of the checkpoint session exists in this run: no later script, no other rubric.
    run.strategy = target.strategy;
    run.data.sessions = [...run.data.sessions.slice(0, stop.index), { ...session, turns: [session.turns[0]!] }];
    run.data.rubrics = run.data.rubrics.filter(rubric => rubric.id === stop.id);
    if (run.data.reporting) run.data.reporting.categories = run.data.reporting.categories.filter(group => group.checkpointIds.includes(stop.id)).map(group => ({ ...group, checkpointIds: [stop.id] }));
    await atomicWrite(runtimeFile(root, 'study-run.json'), JSON.stringify(run, null, 2));
    await saveJson(runtimeFile(root, 'evaluation.json'), { version: 1, adapterId: options.adapter.id, strategy: target.strategy, casePath: 'checkpoint-seed', fingerprint: run.data.fingerprint,
      sessions: Object.fromEntries(Object.entries(run.sessions).map(([id, value]) => [id, value.threadId])), executions: {} }, true);
    await saveJson(join(root, 'checkpoint-seed.json'), { checkpointId: stop.id, sessionId: session.id, strategy: target.strategy, reference: referenceRoot, referenceStrategy: reference.strategy,
      sharedHistorySessions: stop.index, memory: sameStrategy ? 'copied from the reference run at this checkpoint' : 'rebuilt from the recorded history by this strategy', createdAtUtc: new Date().toISOString() }, true);
    seeds.push({ checkpointId: stop.id, sessionId: session.id, root });
  }
  return { strategy: target.strategy, caseId: reference.data.caseId, seeds, skipped: planned.filter(stop => !stops.some(value => value.id === stop.id)).map(stop => stop.id) };
}

export const JUDGE_ATTEMPTS = 3;
/**
 * Judge one finished checkpoint. A judge error means the judge's own output was unusable (for example a
 * citation that does not match the evidence), not that the actor failed, so the same frozen result is
 * judged again, up to JUDGE_ATTEMPTS in total. Every attempt keeps its own directory; a pass or fail is final.
 */
export async function judgeWithRetry(root: string, adapter: Pick<EvaluationAdapter, 'judge'> & Partial<Pick<EvaluationAdapter, 'id'>>, timeoutMs?: number) {
  const existing = (await readdir(join(root, 'results'))).filter(name => name === 'scores' || name.startsWith('scores-retry-')).length;
  let verdict = 'judge_error', environmentValidity = 'unassessed', attempts = existing;
  while (attempts < JUDGE_ATTEMPTS && verdict === 'judge_error') {
    attempts++;
    const report = await judgeEvaluation({ root, output: join(root, 'results', attempts === 1 ? 'scores' : 'scores-retry-' + attempts), adapter, timeoutMs });
    verdict = report.content[0]?.verdict ?? 'unrated'; environmentValidity = report.content[0]?.environmentValidity ?? 'unassessed';
  }
  return { contentVerdict: verdict, environmentValidity, judgeAttempts: attempts };
}

/** Run each seeded checkpoint's first message, judge it, and collect one row per checkpoint. */
export async function runCheckpoints(options: { reference: string; strategy: string; output: string; adapter: EvaluationAdapter; only?: string; timeoutMs?: number }) {
  const seeded = await seedCheckpoints(options);
  const rows = [];
  for (const seed of seeded.seeds) {
    const row: Record<string, unknown> = { checkpointId: seed.checkpointId, strategy: seeded.strategy };
    setModelUsageLog(join(seed.root, 'results', 'model-usage.jsonl'));
    try {
      await runEvaluation({ root: seed.root, strategy: seeded.strategy, adapter: options.adapter, resume: true, timeoutMs: options.timeoutMs });
      const run = await readJson(runtimeFile(seed.root, 'study-run.json')) as StudyRun;
      Object.assign(row, { firstTurnUsage: run.sessions[seed.sessionId]!.turns[0]!.usage });
      Object.assign(row, await judgeWithRetry(seed.root, options.adapter, options.timeoutMs));
    } catch (error) { row.error = String(error); }
    rows.push({ ...row, root: seed.root });
  }
  setModelUsageLog(undefined);
  const summary = { schemaVersion: 'memory-checkpoint-comparison-v1', protocol: PROTOCOL, caseId: seeded.caseId, strategy: seeded.strategy, reference: resolve(options.reference), rows, skippedCheckpoints: seeded.skipped,
    notes: ['contentVerdict is the judge label for the first result; environment validity is not assessed here.', 'firstTurnUsage counts the actor only. Memory upkeep for the shared history is in memory-build-usage.jsonl.'] };
  await saveJson(join(resolve(options.output), 'summary.json'), summary, true);
  return summary;
}

/**
 * Bring every strategy up to `repeats` finished comparisons against one reference run. Comparisons that
 * already exist beside the reference count, so an interrupted batch can simply be started again.
 */
export async function batchCheckpoints(options: { reference: string; repeats: number; adapterFor: (strategy: string, root: string) => Promise<EvaluationAdapter> | EvaluationAdapter; timeoutMs?: number; progress?: (line: unknown) => void }) {
  const reference = resolve(options.reference), parent = dirname(reference);
  const finished: Record<string, number> = Object.fromEntries(STRATEGY_ORDER.map(strategy => [strategy, 0]));
  const taken = new Set(await readdir(parent));
  for (const name of taken) {
    let summary: any;
    try { summary = await readJson(join(parent, name, 'summary.json')); } catch { continue; }
    if (summary?.schemaVersion === 'memory-checkpoint-comparison-v1' && (summary.protocol?.version ?? 1) === PROTOCOL.version && resolve(summary.reference) === reference && !summary.rows.some((row: any) => row.error) && summary.strategy in finished) finished[summary.strategy]!++;
  }
  const started = [];
  for (let round = 1; round <= options.repeats; round++) for (const strategy of STRATEGY_ORDER) {
    if (finished[strategy]! >= round) continue;
    let index = 1, name: string;
    do { name = `p${PROTOCOL.version}-${STRATEGY_SHORT[strategy]}-r${index++}`; } while (taken.has(name));
    taken.add(name);
    const output = join(parent, name);
    options.progress?.({ starting: name, strategy, round });
    const summary = await runCheckpoints({ reference, strategy, output, adapter: await options.adapterFor(strategy, output), timeoutMs: options.timeoutMs });
    const verdicts = summary.rows.map((row: any) => row.contentVerdict ?? 'error');
    options.progress?.({ finished: name, strategy, verdicts });
    started.push({ run: name, strategy, verdicts });
  }
  return { reference, repeats: options.repeats, alreadyFinished: finished, ran: started };
}

/** Judge again every checkpoint in finished comparisons whose judge errored. Actor results are not touched. */
export async function rejudgeErrors(runsDirectory: string, adapter: Pick<EvaluationAdapter, 'judge'> & Partial<Pick<EvaluationAdapter, 'id'>>, timeoutMs?: number) {
  const directory = resolve(runsDirectory), done = [];
  for (const caseEntry of await readdir(directory, { withFileTypes: true })) {
    if (!caseEntry.isDirectory()) continue;
    for (const name of await readdir(join(directory, caseEntry.name))) {
      const path = join(directory, caseEntry.name, name, 'summary.json');
      let summary: any;
      try { summary = await readJson(path); } catch { continue; }
      if (summary?.schemaVersion !== 'memory-checkpoint-comparison-v1') continue;
      let changed = false;
      for (const row of summary.rows) {
        if (row.contentVerdict !== 'judge_error') continue;
        const root = join(directory, caseEntry.name, name, row.checkpointId);
        setModelUsageLog(join(root, 'results', 'model-usage.jsonl'));
        const result = await judgeWithRetry(root, adapter, timeoutMs);
        done.push({ run: caseEntry.name + '/' + name, checkpointId: row.checkpointId, ...result });
        if (result.contentVerdict !== 'judge_error') { Object.assign(row, result); changed = true; }
        else row.judgeAttempts = result.judgeAttempts;
      }
      if (changed) await saveJson(path, summary);
    }
  }
  setModelUsageLog(undefined);
  return done;
}
