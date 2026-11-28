import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { runEvaluation, readJson, saveJson, type EvaluationAdapter } from './evaluator.js';
import { baselineMemoryProvider, baselineAdapter, BaselineMemory, type BaselineStrategy } from './baselineProviders.js';
import { MemoryPilot } from './pilot.js';

const parents: string[] = [];
afterEach(async () => {
  for (const parent of parents.splice(0)) {
    if (dirname(parent) !== resolve(tmpdir()) || !basename(parent).startsWith('memory-baseline-test-')) throw Error('unsafe_test_cleanup');
    await rm(parent, {recursive:true, force:true});
  }
});
// Two short sessions cut from the authored Noah case; replies are synthetic, so nothing here is a score.
async function fixture() {
  const parent = await mkdtemp(join(tmpdir(),'memory-baseline-test-')); parents.push(parent);
  const casePath = join(parent,'case');
  await cp(resolve('evaluation/cases/noah'),casePath,{recursive:true});
  const manifest = await readJson(join(casePath,'case.json'));
  manifest.sessionCount=2; manifest.checkpointCount=1;
  await saveJson(join(casePath,'case.json'),manifest);
  const trace = await readJson(join(casePath,'controller/trace.json'));
  const base = trace.sessions[0];
  trace.sessions=[{...base,turns:[{id:'T1',user:'Compare these roles. This is an infrastructure fixture.'}]},
    {...base,id:'S2',clock:'2027-01-05T09:00:00-08:00',siteBefore:{publishJobIds:[],releaseInterviewPacketIds:[]},requiresCompletedSessions:['S1'],checkpointId:'NOAH-P1',turns:[{id:'T1',user:'Compare them again using the allowed history.'}]}];
  await saveJson(join(casePath,'controller/trace.json'),trace);
  const rubrics=await readJson(join(casePath,'evaluator/checkpoints.json'));
  rubrics.checkpoints=[{...rubrics.checkpoints[0],sessionId:'S2',sources:[{source:'core://S1/T1',quote:trace.sessions[0].turns[0].user}],currentEvidence:{jobIds:base.jobIds,formIds:[],packetIds:[]}}];
  rubrics.reporting.categories=[{id:'correction',label:'correction',checkpointIds:['NOAH-P1']}];
  await saveJson(join(casePath,'evaluator/checkpoints.json'),rubrics);
  return {parent,casePath,root:join(parent,'run'),jobId:base.jobIds[0] as string};
}
type Seen = {api: (path: string) => Promise<any>; page: string};
function driver(strategy: BaselineStrategy, jobId: string, inSecondSession: (seen: Seen) => Promise<void>, overrides: Partial<EvaluationAdapter> = {}): EvaluationAdapter {
  return {id:'synthetic-baseline-driver',kind:'infrastructure-test',memoryProvider:baselineMemoryProvider(strategy),
    openSession:async ({sessionId,threadId})=>({threadId:threadId ?? 'synthetic-'+sessionId}),
    act:async ({request,directory}: any)=>{
      if (request.sessionId==='S1') {
        const saved = await fetch(request.site+'/api/action',{method:'POST',body:JSON.stringify({operation:'decide',requestId:'decide-1',decisions:[{jobId,disposition:'shortlist',reason:'Marigold fixture reason.'}]})});
        expect(saved.status).toBe(200);
        await writeFile(join(directory,'actor-trace.json'),JSON.stringify([{tool:'browser.open',arguments:{url:'fixture'},output:'Heliotrope page text. '+'x'.repeat(5000)}]));
      } else await inSecondSession({api:async path=>(await fetch(request.site+path)).json(),page:await (await fetch(request.site+'/history')).text()});
      return {assistant:'Synthetic fixture reply about the Quillon role; no model was called.',executionId:request.sessionId+'-'+request.turnId,continuation:'continue'};
    },
    review:async ()=>{throw Error('a baseline without summaries must not request a session review');},
    judge:async ()=>{throw Error('synthetic judge intentionally absent');},...overrides};
}
const initialDocuments = async (root: string) => (await readJson(join(root,'data','runtime','study-run.json'))).data.documents;
const memoryDocuments = async (root: string) => Object.fromEntries(await Promise.all(['profile','job-selection','application-answers','interview-preparation'].map(async name=>[name,await readFile(join(root,'data','runtime','memory',name+'.md'),'utf8')])));

test('core-interaction archives replies, never consolidates and serves only conversation text',async()=>{
  const f=await fixture();let checked=false;
  const status=await runEvaluation({...f,strategy:'core-interaction',adapter:driver('core-interaction',f.jobId,async seen=>{
    const hits=await seen.api('/api/history?query=quillon');
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({source:'core://S1/T1',sessionId:'S1',id:'T1'});
    expect(hits[0].trace).toBeUndefined();
    expect(await seen.api('/api/history?query=marigold')).toEqual([]); // Site actions are not part of Core.
    expect(await seen.api('/api/history?query=allowed%20history')).toEqual([]); // The open session is not history yet.
    expect((await seen.api('/api/context')).history.sessionIndex).toBeUndefined();
    checked=true;
  })});
  expect(checked).toBe(true);
  expect(status).toMatchObject({phase:'complete',recordedTurns:2,strategy:'core-interaction',memoryRevision:0});
  expect(await memoryDocuments(f.root)).toEqual(await initialDocuments(f.root));
  const store=await new BaselineMemory('core-interaction',join(f.root,'data','runtime','memory')).inspect();
  expect(store.sessions.map(s=>[s.id,s.closed,s.review?.changed,s.summary,s.trace])).toEqual([['S1',true,false,undefined,undefined],['S2',true,false,undefined,undefined]]);
  await expect(new MemoryPilot(f.root).status()).rejects.toThrow('invalid_research_run'); // Never reopened as the reference method.
},60000);

test('raw-trace also keeps saved site actions and a host-supplied actor trace, with long output cut',async()=>{
  const f=await fixture();let checked=false;
  await runEvaluation({...f,strategy:'raw-trace',adapter:driver('raw-trace',f.jobId,async seen=>{
    const byAction=await seen.api('/api/history?query=marigold');
    expect(byAction).toHaveLength(1);
    expect(byAction[0].trace.siteActions[0]).toMatchObject({operation:'decide',requestId:'decide-1'});
    const byTool=await seen.api('/api/history?query=heliotrope');
    expect(byTool[0].trace.actorTrace[0].tool).toBe('browser.open');
    expect(byTool[0].trace.actorTrace[0].output).toMatch(/1022 more characters not retained\]$/);
    expect((await seen.api('/api/history?source=core%3A%2F%2FS1%2FT1')).trace.siteActions).toHaveLength(1);
    expect(seen.page).toContain('saved actions and retained tool output');
    checked=true;
  })});
  expect(checked).toBe(true);
  expect(await memoryDocuments(f.root)).toEqual(await initialDocuments(f.root));
  const store=await new BaselineMemory('raw-trace',join(f.root,'data','runtime','memory')).inspect();
  expect(store.sessions.map(s=>s.trace?.actorTraceTurns)).toEqual([1,0]); // S2 had no actor trace file: recorded, not invented.
},60000);

test('session-summary-core stores one summary per session and lists it for locating sessions',async()=>{
  const f=await fixture();let checked=false;const reviewed: any[]=[];
  const review=async (archive: any)=>{reviewed.push(archive);return {baseRevision:archive.baseRevision,reason:'fixture',edits:[],summary:'Fixture summary: compared roles and shortlisted one (Saffron marker).'};};
  await runEvaluation({...f,strategy:'session-summary-core',adapter:driver('session-summary-core',f.jobId,async seen=>{
    const hits=await seen.api('/api/history?query=saffron');
    expect(hits).toEqual([expect.objectContaining({source:'core://S1/summary',kind:'session-summary',turnSources:['core://S1/T1']})]);
    expect((await seen.api('/api/history?source=core%3A%2F%2FS1%2Fsummary')).assistant).toContain('Saffron');
    expect((await seen.api('/api/history?query=quillon'))[0].source).toBe('core://S1/T1'); // Original wording stays reachable.
    expect((await seen.api('/api/context')).history.sessionIndex).toEqual([{sessionId:'S1',source:'core://S1/summary',summary:expect.stringContaining('Saffron')}]);
    expect(seen.page).toContain('Earlier sessions');expect(seen.page).toContain('Saffron marker');
    checked=true;
  },{review})});
  expect(checked).toBe(true);
  expect(reviewed).toHaveLength(2);
  expect(reviewed[0].core).toEqual([expect.objectContaining({id:'T1',source:'core://S1/T1'})]);
  expect(await memoryDocuments(f.root)).toEqual(await initialDocuments(f.root));
},60000);

test('a missing summary stops the run instead of degrading to core-interaction, and resume retries it',async()=>{
  const f=await fixture();
  const empty=driver('session-summary-core',f.jobId,async()=>{},{review:async (archive: any)=>({baseRevision:archive.baseRevision,reason:'fixture',edits:[]})});
  await expect(runEvaluation({...f,strategy:'session-summary-core',adapter:empty})).rejects.toThrow('session_summary_required');
  const good=driver('session-summary-core',f.jobId,async()=>{},{review:async (archive: any)=>({baseRevision:archive.baseRevision,reason:'fixture',edits:[],summary:'Recovered summary.'})});
  expect(await runEvaluation({root:f.root,strategy:'session-summary-core',adapter:good,resume:true})).toMatchObject({phase:'complete',recordedTurns:2});
},60000);

test('the file-bridge baseline adapter is strategy-specific and only summaries call a model',async()=>{
  const raw=baselineAdapter('raw-trace','/unused'), core=baselineAdapter('core-interaction','/unused');
  expect(raw.id).not.toBe(core.id);expect(raw.kind).toBe('live');expect(raw.memoryProvider?.strategy).toBe('raw-trace');
  await expect(raw.review({})).rejects.toThrow('baseline_has_no_session_review');
  await expect(core.review({})).rejects.toThrow('baseline_has_no_session_review');
});
