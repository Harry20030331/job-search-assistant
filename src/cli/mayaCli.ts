import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jevReadiness } from '../matching/jev.js';
import { loadStudyCase } from '../memoryStudy/caseLoader.js';
import { codexDispatcher } from '../memoryStudy/codexDispatcher.js';
import { judgeEvaluation, readJson, runEvaluation } from '../memoryStudy/evaluator.js';
import { selectMayaTrace } from '../memoryStudy/mayaTrace.js';
import { runtimeFile } from '../memoryStudy/layout.js';
import { setModelUsageLog } from '../memoryStudy/localJudge.js';
import type { CaseData, StudyRun } from '../memoryStudy/types.js';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const casePath = join(repo, 'evaluation/cases/maya');
const runs = join(repo, 'evaluation/runs/maya');
const progress = (line: string) => console.log(line);

async function writeTrajectory(folder: string, root: string, data: CaseData) {
  const trace: StudyRun = await readJson(runtimeFile(root, 'study-run.json'));
  if (trace.data.fingerprint !== data.fingerprint || trace.cursor.phase !== 'complete' ||
      trace.data.rubrics.map(r => r.id).join() !== data.rubrics.map(r => r.id).join() ||
      trace.data.sessions.map(s => s.id).join() !== data.sessions.map(s => s.id).join() ||
      trace.fictional !== true || trace.mode !== 'manual-development' || trace.control) {
    throw Error('Expected a completed fictional Maya trajectory for the current case.');
  }
  const lines = ['# Maya’s trajectory', '', `Source: \`${relative(repo, root)}\``, ''];
  for (const session of data.sessions) {
    const recorded = trace.sessions[session.id];
    if (!recorded?.closed || recorded.turns.length !== session.turns.length) throw Error('Incomplete session: ' + session.id);
    lines.push(`## ${session.id} · ${session.title}`, '');
    for (const [index, turn] of recorded.turns.entries()) {
      const expected = session.turns[index]!;
      if (turn.id !== expected.id || turn.user !== expected.user || !turn.assistant.trim()) {
        throw Error('Turn mismatch: ' + session.id + '/' + expected.id);
      }
      const actions = trace.events.filter(e => e.sessionId === session.id && e.turnId === turn.id);
      lines.push(`### ${session.id}/${turn.id}`, '', '**Maya**', '', turn.user, '', '**Agent**', '', turn.assistant, '');
      if (actions.length) lines.push('Saved actions: ' + actions.map(e => e.operation).join(', '), '');
    }
  }
  for (const rubric of data.rubrics) {
    const capture = await readJson(join(root, 'results', rubric.id + '.json'));
    const input = await readJson(join(root, 'results', `input-${rubric.sessionId}-${rubric.turnId}.json`));
    const turn = trace.sessions[rubric.sessionId]?.turns.find(item => item.id === rubric.turnId);
    if (!turn || capture.caseFingerprint !== data.fingerprint || input.caseFingerprint !== data.fingerprint ||
        capture.checkpointId !== rubric.id || capture.sessionId !== rubric.sessionId || capture.turn.id !== turn.id ||
        capture.turn.assistant !== turn.assistant || input.context.user !== turn.user ||
        input.context.sessionId !== rubric.sessionId || input.context.turnId !== turn.id) {
      throw Error('Checkpoint evidence mismatch: ' + rubric.id);
    }
  }
  await writeFile(join(folder, 'trajectory.md'), lines.join('\n'));
}

async function main() {
  const [mode, ...extra] = process.argv.slice(2);
  if (!['run','judge'].includes(mode ?? '') || extra.length) throw Error('Use npm run maya or npm run maya:judge.');
  const data = await loadStudyCase(casePath);
  const fresh = mode === 'run' && (await jevReadiness()).configured;
  if (mode === 'run' && !fresh) progress('No TypeSafe key found. Grading Maya’s saved trace.');
  await mkdir(runs, {recursive: true});
  const saved = fresh ? undefined : await selectMayaTrace(runs, data.fingerprint);
  const folder = await mkdtemp(join(runs, fresh ? 'full-' : 'judge-'));
  const root = saved ?? join(folder, 'run');
  const adapter = codexDispatcher(join(folder, 'mailbox'));
  setModelUsageLog(join(folder, 'model-usage.jsonl'));
  progress('Output: ' + folder);
  if (fresh) {
    const turns = data.sessions.reduce((sum, session) => sum + session.turns.length, 0);
    progress(`Running Maya · ${data.sessions.length} sessions · ${turns} turns · ${data.rubrics.length} checkpoints.`);
    await runEvaluation({root, casePath, strategy: 'source-linked-preferences', adapter, progress});
  }
  progress('Grading trace: ' + relative(repo, root));
  await writeTrajectory(folder, root, data);
  const scores = join(folder, 'scores');
  const report = await judgeEvaluation({root, output: scores, adapter, progress});
  const lines = ['# Maya’s checkpoint scores', '', '[Read the full trajectory](trajectory.md) · [Judge report](scores/report.json)', ''];
  for (const row of report.content) {
    const error = row.verdict === 'judge_error';
    const evidence = row.checkpointId + (error ? '-error.json' : '-validated.json');
    const judgment = await readJson(join(scores, evidence));
    const rubric = data.rubrics.find(item => item.id === row.checkpointId)!;
    lines.push(`## ${row.checkpointId} · ${rubric.sessionId}/${rubric.turnId} · ${row.verdict}`, '',
      error ? 'The judge could not validate a rating for this checkpoint.' : judgment.ratings.checkpointVerdict.reason, '',
      `[Judge evidence](scores/${evidence}) · [Frozen input and response](scores/${row.checkpointId}-packet.json)`, '');
  }
  const passed = report.content.filter(row => row.verdict === 'pass').length;
  const errors = report.content.filter(row => row.verdict === 'judge_error').length;
  const summary = `${passed} of ${data.rubrics.length} checkpoints passed on this trace.` +
    (errors ? ` ${errors} could not be graded; see the diagnostics below.` : '');
  lines.splice(2, 0, summary, '');
  await writeFile(join(folder, 'score.md'), lines.join('\n'));
  progress(summary);
  progress('Scores: ' + join(folder, 'score.md'));
  progress('Conversation and actions: ' + join(folder, 'trajectory.md'));
  if (errors) process.exitCode = 2;
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
