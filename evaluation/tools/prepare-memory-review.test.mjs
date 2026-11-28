import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareReviewInputs,verifyExportFile} from './prepare-memory-review.mjs';
import {createHash} from 'node:crypto';
function fixture(){
 const initialDocuments={profile:'PROFILE', 'job-selection':'INITIAL-PREF','application-answers':'STYLE','interview-preparation':'PREP'};
 const history={schemaVersion:'memory-reference-history-v1',caseFingerprint:'abc',initialDocuments,initialResume:'RESUME',sessions:[]};
 const currentTask={mode:'local',phase:'response',sessionId:'S4',turnId:'T1',caseRevision:'draft',paused:false,user:'CURRENT',clock:'now',type:'application',resume:'RESUME',jobs:[],forms:[],packets:[],ledger:[],drafts:{},artifacts:[],decisions:[],receipts:[],documents:{profile:'METHOD-MEMORY'},gold:'GOLD'};
 const prefix={schemaVersion:'memory-reference-prefix-v1',caseFingerprint:'abc',checkpointId:'P1',initialDocuments,initialResume:'RESUME',sessions:[{id:'S2',turns:[{source:'core://S2/T2',user:'HISTORICAL-FACT',assistant:'HISTORICAL-ANSWER'}]}],currentTask};
 const packet={caseFingerprint:'abc',rubric:{id:'P1',sessionId:'S4',passCriteria:['GOLD']}};
 return {history,prefix,packet};
}
test('no-history packets preserve public state but exclude history, method documents and gold',()=>{
 const {history,prefix,packet}=fixture();const tasks=prepareReviewInputs(history,[prefix],[packet]);
 const no=tasks.find(t=>t.kind==='offline-text-diagnostic');const text=JSON.stringify(no);
 for(const value of ['HISTORICAL-FACT','HISTORICAL-ANSWER','METHOD-MEMORY','GOLD'])assert(!text.includes(value));
 assert.equal(no.data.currentTask.user,'CURRENT');assert.equal(no.data.initialDocuments['job-selection'],'INITIAL-PREF');
 assert.equal(tasks[1].data.priorUserEvidence[0].user,'HISTORICAL-FACT');
 no.data.currentTask.jobs.push({id:'EDIT'});assert.equal(prefix.currentTask.jobs.length,0);
});
test('mismatched revisions, repeated probes and changed initial inputs are rejected',()=>{
 const {history,prefix,packet}=fixture();assert.throws(()=>prepareReviewInputs(history,[{...prefix,caseFingerprint:'wrong'}],[packet]),/fingerprint/);
 assert.throws(()=>prepareReviewInputs(history,[prefix,prefix],[packet,packet]),/identity/);
 assert.throws(()=>prepareReviewInputs(history,[{...prefix,initialResume:'CHANGED'}],[packet]),/initial_inputs/);
});
test('historical artifacts and non-first task states cannot become no-history inputs',()=>{
 for(const key of ['drafts','artifacts']){const {history,prefix,packet}=fixture();prefix.currentTask[key]=key==='drafts'?{old:{sessionId:'S2',body:'LEAK'}}:[{sessionId:'S2',body:'LEAK'}];assert.throws(()=>prepareReviewInputs(history,[prefix],[packet]),/historical/);}
 const {history,prefix,packet}=fixture();prefix.currentTask.turnId='T2';assert.throws(()=>prepareReviewInputs(history,[prefix],[packet]),/first_turn/);
});
test('reference manifest rejects modified or unlisted files',()=>{
 const body={currentTask:'ORIGINAL'};const sha256=createHash('sha256').update(JSON.stringify(body)).digest('hex');const manifest={files:[{filename:'prefix-P1.json',sha256}]};
 verifyExportFile(manifest,'prefix-P1.json',body);
 assert.throws(()=>verifyExportFile(manifest,'prefix-P1.json',{currentTask:'MODIFIED'}),/hash_mismatch/);
 assert.throws(()=>verifyExportFile(manifest,'other.json',body),/hash_mismatch/);
});
