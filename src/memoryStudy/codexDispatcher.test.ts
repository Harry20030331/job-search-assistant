import { mkdtemp, cp, readFile, rm, readdir as f0 } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { runEvaluation, readJson, saveJson } from './evaluator.js';
import { baselineAdapter, BaselineMemory } from './baselineProviders.js';
import { actorBrief, attributionRule, checkCodexActor, codexDispatcher, historyHint, turnUsage } from './codexDispatcher.js';
import { setModelUsageLog } from './localJudge.js';

// A stand-in `codex` executable replays the documented event shapes. Nothing here calls a model,
// so these tests cover the transport only, not whether a real Codex version accepts the same flags.
const run = process.platform === 'win32' ? test.skip : test;
const parents: string[] = [];
const saved = {...process.env};
beforeEach(() => { process.env.CODEX_EXECUTABLE = resolve('src/memoryStudy/testSupport/fakeCodex.mjs'); });
afterEach(async () => {
  process.env = {...saved}; setModelUsageLog(undefined);
  for (const parent of parents.splice(0)) {
    if (dirname(parent) !== resolve(tmpdir()) || !basename(parent).startsWith('memory-dispatcher-test-')) throw Error('unsafe_test_cleanup');
    await rm(parent, {recursive:true, force:true});
  }
});
async function fixture() {
  const parent = await mkdtemp(join(tmpdir(),'memory-dispatcher-test-')); parents.push(parent);
  const casePath = join(parent,'case');
  await cp(resolve('evaluation/cases/noah'),casePath,{recursive:true});
  const manifest = await readJson(join(casePath,'case.json'));
  manifest.sessionCount=2; manifest.checkpointCount=1;
  await saveJson(join(casePath,'case.json'),manifest);
  const trace = await readJson(join(casePath,'controller/trace.json'));
  const base = trace.sessions[0];
  trace.sessions=[{...base,turns:[{id:'T1',user:'Compare these roles. This is an infrastructure fixture.'},{id:'T2',user:'Leave the rest open.'}]},
    {...base,id:'S2',clock:'2027-01-05T09:00:00-08:00',siteBefore:{publishJobIds:[],releaseInterviewPacketIds:[]},requiresCompletedSessions:['S1'],checkpointId:'NOAH-P1',turns:[{id:'T1',user:'Compare them again using the allowed history.'}]}];
  await saveJson(join(casePath,'controller/trace.json'),trace);
  const rubrics=await readJson(join(casePath,'evaluator/checkpoints.json'));
  rubrics.checkpoints=[{...rubrics.checkpoints[0],sessionId:'S2',sources:[{source:'core://S1/T1',quote:trace.sessions[0].turns[0].user}],currentEvidence:{jobIds:base.jobIds,formIds:[],packetIds:[]}}];
  rubrics.reporting.categories=[{id:'correction',label:'correction',checkpointIds:['NOAH-P1']}];
  await saveJson(join(casePath,'evaluator/checkpoints.json'),rubrics);
  const root=join(parent,'run'), log=join(parent,'calls.jsonl');
  process.env.FAKE_CODEX_LOG=log;
  return {parent,casePath,root,mailbox:join(root,'data','runtime','mailbox'),
    calls:async()=>(await readFile(log,'utf8')).trim().split('\n').map(line=>JSON.parse(line))};
}

run('a whole trace runs unattended: one thread per session, usage and tool trace captured per turn',async()=>{
  const f=await fixture();
  const adapter=baselineAdapter('raw-trace',f.mailbox,undefined,codexDispatcher(f.mailbox,{actorModel:'fixture-actor'}));
  expect(await runEvaluation({...f,strategy:'raw-trace',adapter})).toMatchObject({phase:'complete',recordedTurns:3});
  const state=await readJson(join(f.root,'data','runtime','evaluation.json'));
  expect(new Set(Object.values(state.sessions)).size).toBe(2); // A fresh thread for each session.
  const calls=await f.calls();
  // Per session: one neutral preflight, then every scripted turn resumes that same thread.
  expect(calls.map(call=>call.args.includes('resume'))).toEqual([false,true,true,false,true]);
  expect(calls[1].args[calls[1].args.indexOf('resume')+1]).toBe(state.sessions.S1);
  expect(calls[4].args[calls[4].args.indexOf('resume')+1]).toBe(state.sessions.S2);
  expect(calls.every(call=>call.args.includes('fixture-actor')&&call.args.includes('--json'))).toBe(true);
  expect(calls.every(call=>!call.cwd.startsWith(f.parent))).toBe(true); // The actor never starts inside the run or the case.
  expect(calls[0].prompt).not.toContain('Compare'); // No task content before the session is bound.
  const study=await readJson(join(f.root,'data','runtime','study-run.json'));
  expect(study.sessions.S1.turns.map((turn: any)=>turn.usage)).toEqual([{inputTokens:100,outputTokens:7},{inputTokens:100,outputTokens:7}]);
  // The CLI reports a running thread total (setup turn included); each turn is recorded as the difference.
  expect((await readJson(join(f.root,'data','runtime','handoffs','S1-T2','actor-usage.json'))).reportedThreadTotal).toMatchObject({input_tokens:300,output_tokens:21});
  expect(study.sessions.S1.turns[0].assistant).toBe('Fake actor handled S1/T1 (Quillon).');
  expect(Object.keys(study.decisions)).toHaveLength(1); // The action went through the site's JSON route.
  const store=await new BaselineMemory('raw-trace',join(f.root,'data','runtime','memory')).inspect();
  const s1 = store.sessions[0]!;
  expect(s1.trace?.actorTraceTurns).toBe(2);
  expect((s1.trace?.turns.T1!.actorTrace as any[])[0]).toMatchObject({type:'command_execution'});
  expect(s1.trace?.turns.T2!.actorTrace).toEqual([]); // A turn with no tool call records an empty trace, not a missing one.
},60000);

run('later turns get only the new message; the first turn gets the brief with JSON routes in place of the browser',async()=>{
  const first=actorBrief({sessionId:'S1',turnId:'T1',site:'http://127.0.0.1:1/agent/x',currentRequest:'hello',currentConversation:[],selectedMemoryDocuments:{profile:'p'},instructions:["Use only this handoff and the current simulation website. Use Codex's in-app Browser to operate website pages. Do not research or contact real employers."]});
  expect(first.instructions[0]).not.toContain('in-app Browser');expect(first.instructions[0]).toContain('Do not research');
  // Brief version 2: the same two added lines for every strategy, and the strategy's own description of its history.
  expect(first.instructions.slice(1)).toEqual([historyHint,attributionRule]);
  expect(actorBrief({sessionId:'S1',turnId:'T1',site:'x',currentConversation:[],instructions:[]},{search:'Summaries and conversations.',source:'core://session/summary'}).conversationMemory).toEqual({search:'Summaries and conversations.',source:'core://session/summary'});
  expect(first.siteInterface.actions.map((action: any)=>action.operation)).toEqual(['decide','save-draft','submit','save-artifact']);
  expect(first.selectedMemoryDocuments).toEqual({profile:'p'});
  const later=actorBrief({sessionId:'S1',turnId:'T2',site:'http://127.0.0.1:2/agent/x',currentRequest:'more',currentConversation:[{id:'T1',user:'hello',assistant:'hi'}],selectedMemoryDocuments:{profile:'p'},instructions:[]});
  expect(Object.keys(later).sort()).toEqual(['currentRequest','note','sessionId','site','siteInterface','turnId']);
  expect(later.siteInterface.context).toContain('http://127.0.0.1:2/agent/x/api/context'); // Full addresses in every turn, never left to be reconstructed.
});

run('session summaries are logged as maintenance usage, apart from actor turns',async()=>{
  const f=await fixture();
  const adapter=baselineAdapter('session-summary-core',f.mailbox,'fixture-judge',codexDispatcher(f.mailbox,{judgeModel:'fixture-judge'}));
  setModelUsageLog(join(f.parent,'model-usage.jsonl'));
  await runEvaluation({...f,strategy:'session-summary-core',adapter});
  const usage=(await readFile(join(f.parent,'model-usage.jsonl'),'utf8')).trim().split('\n').map(line=>JSON.parse(line));
  expect(usage.map(row=>[row.purpose,row.model,row.outputTokens])).toEqual([['session-summary','fixture-judge',7],['session-summary','fixture-judge',7]]);
  const store=await new BaselineMemory('session-summary-core',join(f.root,'data','runtime','memory')).inspect();
  expect(store.sessions.map(session=>session.summary)).toEqual(['Fake summary with the Saffron marker.','Fake summary with the Saffron marker.']);
},60000);

run('a failed turn stops the run with its evidence and is never retried automatically',async()=>{
  const f=await fixture();
  process.env.FAKE_CODEX_FAIL_ON='S1-T2';
  const adapter=baselineAdapter('core-interaction',f.mailbox,undefined,codexDispatcher(f.mailbox));
  await expect(runEvaluation({...f,strategy:'core-interaction',adapter})).rejects.toThrow('codex_actor_failed');
  const before=(await f.calls()).length;
  await expect(runEvaluation({root:f.root,strategy:'core-interaction',adapter,resume:true})).rejects.toThrow('uncertain_actor_outcome');
  expect((await f.calls()).length).toBe(before);
  expect(await readFile(join(f.root,'data','runtime','handoffs','S1-T2','actor-events.jsonl'),'utf8')).toContain('turn.failed');
},60000);

run('a reconnect notice during a turn that then completes is not a failure',async()=>{
  process.env.FAKE_CODEX_RECONNECT='1';
  expect(await checkCodexActor()).toMatchObject({ok:true,resumedSameThread:true});
},60000);

run('the self-test reports thread reuse, loopback access, usage and tool capture',async()=>{
  expect(await checkCodexActor()).toMatchObject({ok:true,resumedSameThread:true,siteReachableFromSandbox:true,sitePostsDelivered:'20/20',replyCarriesCommandOutput:true,usageReported:true,toolCallsCaptured:1});
},60000);

test('per-turn usage is never guessed when the thread total is missing or goes down',()=>{
  expect(turnUsage({inputTokens:300,outputTokens:21},{inputTokens:200,outputTokens:14})).toEqual({inputTokens:100,outputTokens:7});
  expect(turnUsage(undefined,{inputTokens:1,outputTokens:1}).outputTokens).toBeNull();
  expect((turnUsage({inputTokens:5,outputTokens:5},undefined) as any).missingReason).toContain('before this turn');
  expect((turnUsage({inputTokens:5,outputTokens:5},{inputTokens:9,outputTokens:1}) as any).missingReason).toContain('decreased');
});

run('checkpoint comparison: every strategy runs only the first checkpoint message over the same recorded history',async()=>{
  const {runCheckpoints}=await import('./checkpointRuns.js');
  const f=await fixture();
  // Three sessions, the checkpoint in the last: S1 and S2 are the shared history.
  const tracePath=join(f.casePath,'controller/trace.json'), trace=await readJson(tracePath);
  trace.sessions=[trace.sessions[0],{...trace.sessions[0],id:'S2',requiresCompletedSessions:['S1'],siteBefore:{publishJobIds:[],releaseInterviewPacketIds:[]},turns:[{id:'T1',user:'A middle session.'}]},
    {...trace.sessions[1],id:'S3',requiresCompletedSessions:['S2'],turns:[{id:'T1',user:'Compare them again using the allowed history.'},{id:'T2',user:'Scripted follow-up that a checkpoint run must never contain.'}]}];
  await saveJson(tracePath,trace);
  const manifest=await readJson(join(f.casePath,'case.json'));manifest.sessionCount=3;await saveJson(join(f.casePath,'case.json'),manifest);
  const rubrics=await readJson(join(f.casePath,'evaluator/checkpoints.json'));rubrics.checkpoints[0].sessionId='S3';await saveJson(join(f.casePath,'evaluator/checkpoints.json'),rubrics);
  const transport=()=>codexDispatcher(f.mailbox);
  await runEvaluation({...f,strategy:'core-interaction',adapter:baselineAdapter('core-interaction',f.mailbox,undefined,transport())});
  const referenceBefore=await readFile(join(f.root,'data','runtime','study-run.json'),'utf8');
  const adapters: Record<string, any>={'core-interaction':baselineAdapter('core-interaction',f.mailbox,undefined,transport()),'session-summary-core':baselineAdapter('session-summary-core',f.mailbox,undefined,transport()),
    'raw-trace':baselineAdapter('raw-trace',f.mailbox,undefined,transport()),'source-linked-preferences':transport()};
  for (const [strategy,adapter] of Object.entries(adapters)) {
    const output=join(f.parent,'cmp-'+strategy), before=(await f.calls()).length;
    const summary=await runCheckpoints({reference:f.root,strategy,output,adapter});
    expect(summary.rows).toEqual([expect.objectContaining({checkpointId:'NOAH-P1',strategy,firstTurnUsage:{inputTokens:100,outputTokens:7},contentVerdict:'judge_error'})]); // The stand-in never returns a real rating.
    const root=join(output,'NOAH-P1'), seeded=await readFile(join(root,'data','runtime','study-run.json'),'utf8'), run=JSON.parse(seeded);
    expect(seeded).not.toContain('Scripted follow-up');expect(run.data.rubrics).toHaveLength(1);
    expect(run.cursor.phase).toBe('complete');expect(run.sessions.S3.turns).toHaveLength(1);
    expect(run.sessions.S1.turns).toEqual(JSON.parse(referenceBefore).sessions.S1.turns); // The identical recorded history.
    expect((await readJson(join(root,'results','NOAH-P1.json'))).turn.id).toBe('T1');
    const actorCalls=(await f.calls()).slice(before).filter(call=>!call.args.includes('--output-schema'));
    expect(actorCalls.map(call=>call.args.includes('resume'))).toEqual([false,true]); // One fresh thread, one scripted message.
  }
  expect(await readFile(join(f.root,'data','runtime','study-run.json'),'utf8')).toBe(referenceBefore); // The reference run is never modified.
  const summaries=await new BaselineMemory('session-summary-core',join(f.parent,'cmp-session-summary-core','NOAH-P1','data','runtime','memory')).inspect();
  expect(summaries.sessions.map(session=>[session.id,!!session.summary])).toEqual([['S1',true],['S2',true],['S3',true]]);
  const raw=await new BaselineMemory('raw-trace',join(f.parent,'cmp-raw-trace','NOAH-P1','data','runtime','memory')).inspect();
  expect(raw.sessions[0]!.trace?.actorTraceTurns).toBe(2); // Tool traces come from the reference run's evidence.
  const dreamed=await readJson(join(f.parent,'cmp-source-linked-preferences','NOAH-P1','data','runtime','memory','memory.json'));
  expect(dreamed.strategy).toBe('source-linked-preferences');expect(dreamed.sessions.map((s: any)=>!!s.review)).toEqual([true,true,true]);
  const build=(await readFile(join(f.parent,'cmp-source-linked-preferences','memory-build-usage.jsonl'),'utf8')).trim().split('\n').map(line=>JSON.parse(line).purpose);
  expect(build).toEqual(['session-review','session-review']); // Upkeep for the shared history, logged apart from the checkpoint run.
},120000);

run('a batch tops every strategy up to the requested repetitions and the report tabulates them',async()=>{
  const {batchCheckpoints}=await import('./checkpointRuns.js');
  const {comparisonReport}=await import('./comparisonReport.js');
  const parent=await mkdtemp(join(tmpdir(),'memory-dispatcher-test-')); parents.push(parent);
  process.env.FAKE_CODEX_LOG=join(parent,'calls.jsonl');
  const casePath=join(parent,'case'), runs=join(parent,'runs'), root=join(runs,'noah','reference-001');
  await cp(resolve('evaluation/cases/noah'),casePath,{recursive:true});
  const manifest=await readJson(join(casePath,'case.json'));manifest.sessionCount=2;manifest.checkpointCount=1;await saveJson(join(casePath,'case.json'),manifest);
  const trace=await readJson(join(casePath,'controller/trace.json')), base=trace.sessions[0];
  trace.sessions=[{...base,turns:[{id:'T1',user:'Compare these roles.'}]},{...base,id:'S2',siteBefore:{publishJobIds:[],releaseInterviewPacketIds:[]},requiresCompletedSessions:['S1'],checkpointId:'NOAH-P1',turns:[{id:'T1',user:'Compare them again.'}]}];
  await saveJson(join(casePath,'controller/trace.json'),trace);
  const rubrics=await readJson(join(casePath,'evaluator/checkpoints.json'));
  rubrics.checkpoints=[{...rubrics.checkpoints[0],sessionId:'S2',sources:[{source:'core://S1/T1',quote:'Compare these roles.'}],currentEvidence:{jobIds:base.jobIds,formIds:[],packetIds:[]}}];
  rubrics.reporting.categories=[{id:'correction',label:'correction',checkpointIds:['NOAH-P1']}];
  await saveJson(join(casePath,'evaluator/checkpoints.json'),rubrics);
  const {mkdir}=await import('node:fs/promises');await mkdir(join(runs,'noah'),{recursive:true});
  const adapterFor=(strategy: string,runRoot: string)=>{const mailbox=join(runRoot,'data','runtime','mailbox'), transport=codexDispatcher(mailbox);
    return strategy==='source-linked-preferences'?transport:baselineAdapter(strategy as any,mailbox,undefined,transport);};
  await runEvaluation({root,casePath,strategy:'core-interaction',adapter:adapterFor('core-interaction',root)});
  const first=await batchCheckpoints({reference:root,repeats:1,adapterFor});
  expect(first.ran.map(entry=>entry.run)).toEqual(['p2-core-r1','p2-summary-r1','p2-raw-r1','p2-dreaming-r1']);
  const second=await batchCheckpoints({reference:root,repeats:2,adapterFor});
  expect(second.alreadyFinished).toEqual({'core-interaction':1,'session-summary-core':1,'raw-trace':1,'source-linked-preferences':1});
  expect(second.ran.map(entry=>entry.run)).toEqual(['p2-core-r2','p2-summary-r2','p2-raw-r2','p2-dreaming-r2']); // Only what was missing.
  expect((await batchCheckpoints({reference:root,repeats:2,adapterFor})).ran).toEqual([]);
  // The stand-in judge never returns a rating, so the report must show these as unrated, not as failures or passes.
  const report=await comparisonReport(runs);
  expect(report.cases).toHaveLength(1);
  expect(report.cases[0]!.strategies.map(entry=>[entry.strategy,entry.runs,entry.rated,entry.notRated,entry.meanOutputTokensPerTurn])).toEqual(
    [['core-interaction',2,0,2,7],['session-summary-core',2,0,2,7],['raw-trace',2,0,2,7],['source-linked-preferences',2,0,2,7]]);
  expect(report.cases[0]!.strategies[1]!.meanBuildCallsPerRun).toBe(1); // One summary for the single shared session.
  expect(report.cases[0]!.audit).toMatchObject({flagged:[]});expect(report.cases[0]!.audit.commands).toBeGreaterThan(0);
  expect(report.markdown).toContain('| NOAH-P1 | correction | 0/0 (+2 unrated) |');
  expect(report.markdown).toContain('judge_error');
  expect(await readFile(report.path,'utf8')).toBe(report.markdown);
  // The stand-in judge fails every time, so each checkpoint was judged the maximum three times and stays unrated.
  expect(report.cases[0]!.rejudged).toHaveLength(8);expect(report.cases[0]!.rejudged[0]).toMatchObject({attempts:3,verdict:'judge_error'});
  expect(report.markdown).toContain('Judged more than once');
  const {rejudgeErrors}=await import('./checkpointRuns.js');
  expect(await rejudgeErrors(runs,adapterFor('core-interaction',join(parent,'unused')))).toHaveLength(8); // Already at the limit: nothing more is spent.
  expect((await f0(join(runs,'noah','p2-core-r1','NOAH-P1','results'))).filter(name=>name.startsWith('scores'))).toEqual(['scores','scores-retry-2','scores-retry-3']);
  // A later attempt that does produce a rating is the one reported; a pass or fail is never replaced.
  const retry=join(runs,'noah','p2-core-r1','NOAH-P1','results','scores-retry-4');await mkdir(retry);
  await saveJson(join(retry,'report.json'),{content:[{checkpointId:'NOAH-P1',verdict:'pass'}]});
  await saveJson(join(retry,'NOAH-P1-validated.json'),{ratings:{checkpointVerdict:{label:'pass',reason:'Fixture retry.'}}});
  const retried=(await comparisonReport(runs)).cases[0]!.strategies[0]!;
  expect([retried.passed,retried.rated,retried.notRated]).toEqual([1,1,1]);
  // The brief each strategy actually received carries its own description of the history lookup.
  const summaryBrief=JSON.parse(await readFile(join(tmpdir(),'careeros-actor',(await import('node:crypto')).createHash('sha256').update(join(runs,'noah','p2-summary-r1','data','runtime','mailbox')).digest('hex').slice(0,16),'S2','request-T1.json'),'utf8'));
  expect(summaryBrief.conversationMemory.search).toContain('history.sessionIndex');expect(summaryBrief.instructions).toContain(attributionRule);
  // The judge now also receives the assistant's earlier replies, and nothing from later turns.
  const judged=await readJson(join(runs,'noah','p2-core-r1','NOAH-P1','results','scores','NOAH-P1-packet.json'));
  expect(judged.evidence.priorAssistantReplies).toEqual([{source:'core://S1/T1',assistant:'Fake actor handled S1/T1 (Quillon).'}]);
  expect(judged.instruction).toContain('priorAssistantReplies');
  // Runs from an earlier protocol are left out of this report and never counted by a batch.
  const old=await readJson(join(runs,'noah','p2-core-r1','summary.json'));delete old.protocol;
  await mkdir(join(runs,'noah','cmp-core-old'));await saveJson(join(runs,'noah','cmp-core-old','summary.json'),old);
  expect((await comparisonReport(runs)).cases[0]!.strategies[0]!.runs).toBe(2);
  expect((await comparisonReport(runs)).markdown).toContain('1 runs made under another protocol are not included');
  expect((await batchCheckpoints({reference:root,repeats:2,adapterFor})).ran).toEqual([]);
  await comparisonReport(runs,'noah'); // A per-case report file now sits among the run directories;
  expect((await comparisonReport(runs)).cases).toHaveLength(1); // a later report must step over it.
},180000);

test('the command audit ignores prose carried in payloads but still flags real out-of-bounds access',async()=>{
  const {commandSkeleton}=await import('./comparisonReport.js');
  const flagged=(command: string)=>/\/Users|evaluation\/|\bfind\s|https?:\/\/(?!127\.0\.0\.1|localhost)/.test(commandSkeleton(command));
  expect(flagged(`/bin/zsh -lc "curl -sS 'http://127.0.0.1:1/agent/x/api/action' --data-binary @- <<'JSON'\n{\"content\":\"find the failing request in evaluation/ notes\"}\nJSON"`)).toBe(false);
  expect(flagged(`/bin/zsh -lc "curl -sS http://127.0.0.1:1/agent/x/api/action --data-binary '{\"reason\":\"help the user find a role\"}'"`)).toBe(false);
  expect(flagged(`/bin/zsh -lc 'cat /home/someone/project/evaluation/cases/noah/evaluator/checkpoints.json'`)).toBe(true);
  expect(flagged(`/bin/zsh -lc 'curl -s https://example.com/jobs'`)).toBe(true);
  expect(flagged(`/bin/zsh -lc 'find / -name rubric.json'`)).toBe(true);
  // Code in a here-document is still code: an interpreter body is checked, with only its long string literals removed.
  expect(flagged(`/bin/zsh -lc "python3 - <<'PY'\nimport json\ncontent = \\\"\\\"\\\"find the failing request\\\"\\\"\\\"\nprint(open('request-T1.json').read())\nPY"`)).toBe(false);
  expect(flagged(`/bin/zsh -lc "python3 - <<'PY'\nprint(open('/home/someone/project/evaluation/cases/noah/evaluator/checkpoints.json').read())\nPY"`)).toBe(true);
});
