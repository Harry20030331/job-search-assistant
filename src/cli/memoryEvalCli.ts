import { resolve, join, dirname } from 'node:path';
import { readdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { runEvaluation, judgeEvaluation, readJson, type EvaluationAdapter } from '../memoryStudy/evaluator.js';
import { fileBridge } from '../memoryStudy/fileBridge.js';
import { baselineAdapter, baselineStrategies, isBaselineStrategy } from '../memoryStudy/baselineProviders.js';
import { checkCodexActor, codexDispatcher } from '../memoryStudy/codexDispatcher.js';
import { setModelUsageLog } from '../memoryStudy/localJudge.js';
import { batchCheckpoints, rejudgeErrors, runCheckpoints } from '../memoryStudy/checkpointRuns.js';
import { comparisonReport } from '../memoryStudy/comparisonReport.js';
import { loadStudyCase } from '../memoryStudy/caseLoader.js';

const [command, ...args] = process.argv.slice(2);
const flags = new Map<string,string>();
try {
  const allowed = ['--case','--root','--run-id','--strategy','--adapter','--output','--validity','--checkpoint','--timeout-ms','--judge-model','--judge-output','--actor','--actor-model','--reference','--repeats','--protocol'];
  for (let i=0; i<args.length; i+=2) {
    if (!allowed.includes(args[i]!) || !args[i+1] || flags.has(args[i]!)) throw new Error('invalid_evaluator_arguments');
    flags.set(args[i]!,args[i+1]!);
  }
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  if (command === 'list') {
    const cases = [];
    for (const id of await readdir(join(repo,'evaluation/cases'))) {
      if (!/^[a-z]+$/.test(id)) continue;
      const path = join(repo,'evaluation/cases',id);
      try {const c = await loadStudyCase(path); cases.push({caseId:c.caseId,casePath:path,sessions:c.sessions.length,checkpoints:c.rubrics.length,caseFingerprint:c.fingerprint});}
      catch (error) {if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;}
    }
    console.log(JSON.stringify({cases, builtInStrategies:['source-linked-preferences', ...baselineStrategies], note:'Baselines keep the initial documents unchanged; pass the same --strategy to resume. Other strategies need --adapter.'},null,2));
  } else if (command === 'actor-check') {
    const result = await checkCodexActor({actorModel:flags.get('--actor-model')});
    console.log(JSON.stringify(result,null,2));
    if (!result.ok) process.exitCode = 1;
  } else if (command === 'rejudge') {
    // Judges again only the checkpoints whose judge errored; no actor runs.
    console.log(JSON.stringify(await rejudgeErrors(join(repo,'evaluation','runs'), fileBridge(join(repo,'evaluation','runs','_judge-mailbox'), flags.get('--judge-model'))),null,2));
  } else if (command === 'report') {
    // Tabulates finished checkpoint comparisons; runs nothing and calls no model.
    const report = await comparisonReport(join(repo,'evaluation','runs'), flags.get('--case'), Number(flags.get('--protocol') ?? 2));
    console.log(report.markdown);
    console.error('written to ' + report.path);
  } else if (['run','resume','judge','checkpoints','batch'].includes(command!)) {
    const caseFlag = flags.get('--case');
    const casePath = caseFlag ? (/^[a-z]+$/.test(caseFlag) ? join(repo,'evaluation/cases',caseFlag) : resolve(caseFlag)) : undefined;
    const runId = flags.get('--run-id') ?? 'run-' + Date.now();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(runId)) throw new Error('invalid_run_id');
    const referenceRoot = flags.has('--reference') ? resolve(flags.get('--reference')!) : undefined;
    if (command === 'checkpoints' && (!referenceRoot || !flags.has('--strategy'))) throw new Error('checkpoints_requires_reference_and_strategy');
    if (command === 'batch' && (!referenceRoot || flags.has('--strategy') || flags.has('--adapter') || flags.has('--root'))) throw new Error('batch_takes_a_reference_and_runs_every_strategy');
    if (!flags.has('--root') && !['checkpoints','batch'].includes(command!) && (command !== 'run' || !casePath)) throw new Error('explicit_root_required');
    // A checkpoint comparison is filed beside its reference run, under its own run id.
    const root = flags.has('--root') ? resolve(flags.get('--root')!) : ['checkpoints','batch'].includes(command!) ? join(dirname(referenceRoot!),runId) : join(repo,'evaluation','runs',(await loadStudyCase(casePath!)).caseId,runId);
    if (command === 'run' && !flags.has('--root')) {const {mkdir}=await import('node:fs/promises');await mkdir(dirname(root),{recursive:true});}
    const timeoutMs = Number(flags.get('--timeout-ms') ?? 600000);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 3600000) throw new Error('invalid_timeout_ms');
    // The same actor and judge settings for any strategy; only the memory behind them changes.
    const adapterFor = (strategy: string | undefined, runRoot: string): EvaluationAdapter => {
      const mailbox = join(runRoot,'data','runtime','mailbox'), actor = flags.get('--actor') ?? 'bridge';
      if (!['bridge','codex'].includes(actor)) throw new Error('invalid_actor: use bridge or codex');
      const transport = actor === 'codex' ? codexDispatcher(mailbox, {judgeModel:flags.get('--judge-model'), actorModel:flags.get('--actor-model')}) : fileBridge(mailbox, flags.get('--judge-model'));
      return isBaselineStrategy(strategy) ? baselineAdapter(strategy, mailbox, flags.get('--judge-model'), transport) : transport;
    };
    if (command === 'batch') {
      const repeats = Number(flags.get('--repeats') ?? 3);
      if (!Number.isInteger(repeats) || repeats < 1 || repeats > 10) throw new Error('invalid_repeats');
      const result = await batchCheckpoints({reference:referenceRoot!,repeats,adapterFor,timeoutMs,progress:line=>console.log(JSON.stringify(line))});
      console.log(JSON.stringify(result,null,2));
      if (result.ran.some(run => run.verdicts.includes('error'))) process.exitCode = 2;
    } else {
    let adapter: EvaluationAdapter;
    if (flags.has('--adapter')) {
      const module = await import(pathToFileURL(resolve(flags.get('--adapter')!)).href);
      adapter = await module.createAdapter({mailboxDirectory:join(root,'data','runtime','mailbox'),judgeModel:flags.get('--judge-model') ?? 'gpt-6.1-sol'});
    } else adapter = adapterFor(flags.get('--strategy'), root);
    // Maintenance and judge calls are logged apart from actor turns, so their output tokens can be reported separately.
    if (command !== 'checkpoints') setModelUsageLog(join(root,'results','model-usage.jsonl')); // The run creates results/ before its first model call.
    if (command === 'checkpoints') {
      const summary = await runCheckpoints({reference:referenceRoot!,strategy:flags.get('--strategy')!,output:root,adapter,only:flags.get('--checkpoint'),timeoutMs});
      console.log(JSON.stringify(summary,null,2));
      if (summary.rows.some(row => 'error' in row)) process.exitCode = 2;
    } else if (command === 'judge') {
      if (!flags.has('--output')) throw new Error('new_judge_output_required');
      const report = await judgeEvaluation({root,output:flags.get('--output')!,adapter,timeoutMs,checkpoint:flags.get('--checkpoint'),validity:flags.has('--validity') ? await readJson(resolve(flags.get('--validity')!)) : undefined});
      console.log(JSON.stringify(report,null,2));
      if (report.content.some(row => row.verdict === 'judge_error')) process.exitCode = 2;
    } else {
      const strategy = flags.get('--strategy') ?? 'source-linked-preferences';
      console.log(JSON.stringify(await runEvaluation({root,casePath,strategy,adapter,resume:command==='resume',timeoutMs,progress:line=>console.error(line)}),null,2));
      const scoreOutput = resolve(flags.get('--judge-output') ?? join(root,'results','scores'));
      let existing;
      try {existing = await readJson(join(scoreOutput,'report.json'));}
      catch (error) {if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;}
      if (existing && !flags.has('--judge-output')) console.log(JSON.stringify({status:'retained-existing-judge-attempt',report:join(scoreOutput,'report.json'),note:'No automatic regrading. Use judge with a fresh output directory for another attempt.'}));
      else {
        const report = await judgeEvaluation({root,output:scoreOutput,adapter,timeoutMs,progress:line=>console.error(line),validity:flags.has('--validity') ? await readJson(resolve(flags.get('--validity')!)) : undefined});
        console.log(JSON.stringify({report:join(scoreOutput,'report.json'),content:report.content,performance:report.performance.primaryOverall},null,2));
        if (report.content.some(row => row.verdict === 'judge_error')) process.exitCode = 2;
      }
    }
    }
  } else throw new Error('usage: memory:eval list | actor-check [--actor-model <id>] | checkpoints --reference <finished-run-dir> --strategy <id> --run-id <new-id> [--actor codex] [--checkpoint <id>] | batch --reference <finished-run-dir> [--repeats 3] [--actor codex] | rejudge | report [--case <id>] [--protocol 1|2] | run --case <id> --strategy <id> --root <new-dir> [--actor bridge|codex] [--actor-model <id>] [--adapter module] | resume --root <dir> [--adapter module] | judge --root <dir> --output <new-dir> [--adapter module] [--validity file]');
} catch (error) {console.error(error instanceof Error ? error.message : String(error)); process.exitCode=1;}
