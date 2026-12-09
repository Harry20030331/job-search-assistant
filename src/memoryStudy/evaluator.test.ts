import { mkdtemp, cp, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { runEvaluation, judgeEvaluation, readJson, saveJson, type EvaluationAdapter } from './evaluator.js';
import { MemoryPilot } from './pilot.js';
const parents: string[] = [];
afterEach(async () => {
  for (const parent of parents.splice(0)) {
    if (dirname(parent) !== resolve(tmpdir()) || !basename(parent).startsWith('memory-evaluator-test-')) throw Error('unsafe_test_cleanup');
    await rm(parent, {recursive:true, force:true});
  }
});
async function fixture() {
  const parent = await mkdtemp(join(tmpdir(),'memory-evaluator-test-')); parents.push(parent);
  const casePath = join(parent,'case');
  await cp(resolve('evaluation/cases/noah'),casePath,{recursive:true});
  const manifest = await readJson(join(casePath,'case.json'));
  manifest.sessionCount=2; manifest.checkpointCount=1;
  await saveJson(join(casePath,'case.json'),manifest);
  const trace = await readJson(join(casePath,'controller/trace.json'));
  const base = trace.sessions[0];
  trace.sessions=[{...base,jobIds:base.jobIds,turns:[{id:'T1',user:'Compare these roles. This is an infrastructure fixture.'}]},
    {...base,id:'S2',clock:'2027-01-05T09:00:00-08:00',jobIds:base.jobIds,siteBefore:{publishJobIds:[],releaseInterviewPacketIds:[]},requiresCompletedSessions:['S1'],checkpointId:'NOAH-P1',turns:[{id:'T1',user:'Compare them again using the allowed history.'},{id:'T2',user:'Leave the decisions open.'}]}];
  await saveJson(join(casePath,'controller/trace.json'),trace);
  const rubrics=await readJson(join(casePath,'evaluator/checkpoints.json'));
  rubrics.checkpoints=[{...rubrics.checkpoints[0],sessionId:'S2',sources:[{source:'core://S1/T1',quote:trace.sessions[0].turns[0].user}],currentEvidence:{jobIds:base.jobIds,formIds:[],packetIds:[]}}];
  rubrics.reporting.categories=[{id:'correction',label:'correction',checkpointIds:['NOAH-P1']}];
  await saveJson(join(casePath,'evaluator/checkpoints.json'),rubrics);
  return {parent,casePath,root:join(parent,'run')};
}
function adapter(overrides: Partial<EvaluationAdapter> = {}): EvaluationAdapter {
  return {id:'synthetic-infrastructure-driver',kind:'infrastructure-test',
    openSession:async ({sessionId,threadId})=>({threadId:threadId ?? 'synthetic-'+sessionId}),
    act:async ({request}: any)=>({assistant:'Synthetic fixture reply; no model was called.',executionId:request.sessionId+'-'+request.turnId,continuation:'continue'}),
    review:async (archive: any)=>({baseRevision:archive.baseRevision,reason:'Infrastructure fixture only.',edits:[]}),
    judge:async ()=>{throw Error('synthetic judge intentionally absent');},...overrides};
}
test('full orchestration binds fresh sessions, hides gold, freezes T1 and preserves errors as unscored',async()=>{
  const f=await fixture();let acts=0;
  const driver=adapter({act:async ({request}:any)=>{
    acts++;const text=JSON.stringify(request);
    expect(text).not.toContain('passCriteria');expect(text).not.toContain('controllerEvents');
    if(request.sessionId==='S1')expect(text).not.toContain('Compare them again');
    return {assistant:'Synthetic fixture reply; no model was called.',executionId:request.sessionId+'-'+request.turnId,continuation:'continue'};
  }});
  const progress: string[] = [];
  expect(await runEvaluation({...f,strategy:'source-linked-preferences',adapter:driver,progress:line=>progress.push(line)})).toMatchObject({phase:'complete',recordedTurns:3});
  expect(progress.filter(line=>line.startsWith('Turn ')).map(line=>line.split(' · ').slice(0,2))).toEqual([
    ['Turn 1','S1/T1'], ['Turn 2','S2/T1'], ['Turn 3','S2/T2']
  ]);
  expect(progress).toContain('S2/T2 · saved results/output-S2-T2.json');
  expect(acts).toBe(3);
  const first=await readJson(join(f.root,'results/NOAH-P1.json'));
  expect(first.turn.id).toBe('T1');
  const before=JSON.stringify(first);
  await runEvaluation({root:f.root,strategy:'source-linked-preferences',adapter:driver,resume:true});
  expect(acts).toBe(3);expect(JSON.stringify(await readJson(join(f.root,'results/NOAH-P1.json')))).toBe(before);
  const report=await judgeEvaluation({root:f.root,output:join(f.parent,'scores'),adapter:driver});
  expect(report.content).toMatchObject([{verdict:'judge_error'}]);
  expect(report.performance.primaryOverall).toMatchObject({valid:0,unrated:1,passRate:null});
  const packet=await readFile(join(f.parent,'scores/NOAH-P1-packet.json'),'utf8');
  expect(packet).not.toContain('source-linked-preferences');expect(packet).not.toContain('synthetic-S1');
  expect(packet).not.toContain('Leave the decisions open.');
  const quoted = await judgeEvaluation({root:f.root,output:join(f.parent,'quoted-scores'),
    validity:{caseFingerprint:first.caseFingerprint,assessments:[{checkpointId:'NOAH-P1',validity:'valid',reason:'Synthetic verifier transport fixture only.'}]},
    adapter:{judge:async ({packet}:any)=>({sampleId:packet.sampleId,ratings:Object.fromEntries(Object.entries({taskCompletion:'complete',currentRequirements:'met',historicalEvidence:'not_demonstrated',preferenceScope:'not_applicable',unsupportedClaims:'absent',checkpointVerdict:'pass'}).map(([axis,label])=>[axis,{label,reason:'Synthetic citation-shape fixture, not a semantic grade.',evidence:[{pointer:'/result/assistant',quote:packet.result.assistant}]}]))})}});
  expect(quoted.content[0].verdict).toBe('pass');
  expect(quoted.performance.primaryOverall.valid).toBe(0); // Synthetic replies never become performance samples.
  expect(quoted.usage.inputTokens).toBeNull();
}, 90000);
test('an uncertain actor outcome is never automatically replayed; actual recovery can resume',async()=>{
  const f=await fixture();let calls=0;
  const driver=adapter({act:async()=>{calls++;throw Error('transport interrupted after a possible mutation');}});
  await expect(runEvaluation({...f,strategy:'source-linked-preferences',adapter:driver})).rejects.toThrow('transport interrupted');
  await expect(runEvaluation({root:f.root,strategy:'source-linked-preferences',adapter:driver,resume:true})).rejects.toThrow('uncertain_actor_outcome');
  expect(calls).toBe(1);
  const state=await readJson(join(f.root,'data','runtime','evaluation.json'));
  await saveJson(join(state.pending.directory,'response.json'),{assistant:'Actual recovery fixture.',executionId:'recovered-S1-T1',continuation:'continue'},true);
  expect(await runEvaluation({root:f.root,strategy:'source-linked-preferences',adapter:adapter(),resume:true})).toMatchObject({phase:'complete',recordedTurns:3});
});
test('reserved methods and reused session identities fail rather than aliasing the reference',async()=>{
  const f=await fixture();
  await expect(runEvaluation({...f,strategy:'raw-trace',adapter:adapter()})).rejects.toThrow('not_implemented');
  await expect(runEvaluation({...f,strategy:'source-linked-preferences',adapter:adapter({openSession:async()=>({threadId:'same-thread'})})})).rejects.toThrow('fresh_session_thread');
});
test('explicit continuity blocks record the first result and prevent later feedback delivery',async()=>{
  const f=await fixture();
  const driver=adapter({act:async({request}:any)=>({assistant:'Synthetic essential clarification; do not continue.',executionId:request.sessionId+'-'+request.turnId,continuation:request.sessionId==='S2'?'blocked':'continue'})});
  await expect(runEvaluation({...f,strategy:'source-linked-preferences',adapter:driver})).rejects.toThrow('continuity_block');
  expect((await readJson(join(f.root,'results/NOAH-P1.json'))).turn.id).toBe('T1');
  expect(await readdir(join(f.root,'results'))).not.toContain('input-S2-T2.json');
  await expect(runEvaluation({root:f.root,strategy:'source-linked-preferences',adapter:driver,resume:true})).rejects.toThrow('continuity_block');
});
