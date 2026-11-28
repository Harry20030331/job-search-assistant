import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildValidationBatch} from './prepare-judge-validation.mjs';
import {compareControlTargets} from './check-judge-controls.mjs';
test('authored target checks never acquire a human-gold status or a strategy score',()=>{
 const batch=buildValidationBatch();const model=batch.packets.map(packet=>{const key=batch.key.find(key=>key.sampleId===packet.sampleId);return {sampleId:packet.sampleId,ratings:Object.fromEntries(Object.entries(key.expectation.labels).map(([axis,label])=>[axis,{label,reason:'Test rating.',evidence:['/result/assistant']}]))};});
 const report=compareControlTargets(batch.packets,batch.key,model);
 assert.equal(report.eligibleControls,8);assert.equal(report.dimensions.checkpointVerdict.agreed,8);assert.equal(report.passRate,undefined);assert(report.status.includes('not_human_calibration'));
 const bad=structuredClone(batch.key);bad[0].expectation.status='human_gold';assert.throws(()=>compareControlTargets(batch.packets,bad,model),/author_hypothesis/);
});
test('a missing target dimension cannot silently enter the comparison',()=>{
 const batch=buildValidationBatch();delete batch.key[0].expectation.labels.preferenceScope;
 assert.throws(()=>compareControlTargets(batch.packets,batch.key,[]),/dimensions_required/);
});
