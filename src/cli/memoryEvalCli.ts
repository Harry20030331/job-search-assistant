import { resolve, join, dirname } from 'node:path';
import { readdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { runEvaluation, judgeEvaluation, readJson, type EvaluationAdapter } from '../memoryStudy/evaluator.js';
import { fileBridge } from '../memoryStudy/fileBridge.js';
import { baselineAdapter, baselineStrategies, isBaselineStrategy } from '../memoryStudy/baselineProviders.js';
import { loadStudyCase } from '../memoryStudy/caseLoader.js';

const [command, ...args] = process.argv.slice(2);
const flags = new Map<string,string>();
try {
  const allowed = ['--case','--root','--run-id','--strategy','--adapter','--output','--validity','--checkpoint','--timeout-ms','--judge-model','--judge-output'];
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
  } else if (['run','resume','judge'].includes(command!)) {
    const caseFlag = flags.get('--case');
    const casePath = caseFlag ? (/^[a-z]+$/.test(caseFlag) ? join(repo,'evaluation/cases',caseFlag) : resolve(caseFlag)) : undefined;
    const runId = flags.get('--run-id') ?? 'run-' + Date.now();
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(runId)) throw new Error('invalid_run_id');
    if (!flags.has('--root') && (command !== 'run' || !casePath)) throw new Error('explicit_root_required');
    const root = flags.has('--root') ? resolve(flags.get('--root')!) : join(repo,'evaluation','runs',(await loadStudyCase(casePath!)).caseId,runId);
    if (command === 'run' && !flags.has('--root')) {const {mkdir}=await import('node:fs/promises');await mkdir(dirname(root),{recursive:true});}
    const timeoutMs = Number(flags.get('--timeout-ms') ?? 600000);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 3600000) throw new Error('invalid_timeout_ms');
    let adapter: EvaluationAdapter;
    if (flags.has('--adapter')) {
      const module = await import(pathToFileURL(resolve(flags.get('--adapter')!)).href);
      adapter = await module.createAdapter({mailboxDirectory:join(root,'data','runtime','mailbox'),judgeModel:flags.get('--judge-model') ?? 'gpt-6.1-sol'});
    } else {
      const requested = flags.get('--strategy'), mailbox = join(root,'data','runtime','mailbox');
      adapter = isBaselineStrategy(requested) ? baselineAdapter(requested, mailbox, flags.get('--judge-model')) : fileBridge(mailbox, flags.get('--judge-model'));
    }
    if (command === 'judge') {
      if (!flags.has('--output')) throw new Error('new_judge_output_required');
      const report = await judgeEvaluation({root,output:flags.get('--output')!,adapter,timeoutMs,checkpoint:flags.get('--checkpoint'),validity:flags.has('--validity') ? await readJson(resolve(flags.get('--validity')!)) : undefined});
      console.log(JSON.stringify(report,null,2));
      if (report.content.some(row => row.verdict === 'judge_error')) process.exitCode = 2;
    } else {
      const strategy = flags.get('--strategy') ?? 'source-linked-preferences';
      console.log(JSON.stringify(await runEvaluation({root,casePath,strategy,adapter,resume:command==='resume',timeoutMs}),null,2));
      const scoreOutput = resolve(flags.get('--judge-output') ?? join(root,'results','scores'));
      let existing;
      try {existing = await readJson(join(scoreOutput,'report.json'));}
      catch (error) {if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;}
      if (existing && !flags.has('--judge-output')) console.log(JSON.stringify({status:'retained-existing-judge-attempt',report:join(scoreOutput,'report.json'),note:'No automatic regrading. Use judge with a fresh output directory for another attempt.'}));
      else {
        const report = await judgeEvaluation({root,output:scoreOutput,adapter,timeoutMs,validity:flags.has('--validity') ? await readJson(resolve(flags.get('--validity')!)) : undefined});
        console.log(JSON.stringify({report:join(scoreOutput,'report.json'),content:report.content,performance:report.performance.primaryOverall},null,2));
        if (report.content.some(row => row.verdict === 'judge_error')) process.exitCode = 2;
      }
    }
  } else throw new Error('usage: memory:eval list | run --case <id> --strategy <id> --root <new-dir> [--adapter module] | resume --root <dir> [--adapter module] | judge --root <dir> --output <new-dir> [--adapter module] [--validity file]');
} catch (error) {console.error(error instanceof Error ? error.message : String(error)); process.exitCode=1;}
