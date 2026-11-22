import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildValidationBatch} from './prepare-judge-validation.mjs';
import {ratingPolicyVersion} from './judge-policy.mjs';
import {validateRating,renderReviewEvidence} from './prepare-judge-calibration.mjs';
import {citationSchema} from './judge-citations.mjs';
test('new controls separate author hypotheses from model inputs and carry the confirmed policy',()=>{
 const batch=buildValidationBatch();assert.equal(batch.packets.length,8);assert.equal(batch.humanIds.length,8);
 assert.equal(new Set(batch.packets.map(p=>p.sampleId)).size,8);
 for(const packet of batch.packets){assert.equal(packet.ratingPolicyVersion,ratingPolicyVersion);assert(!Object.hasOwn(packet,'expectation'));assert(!JSON.stringify(packet).includes('author_hypothesis_only'));assert(!packet.instruction.includes('J001'));assert(!JSON.stringify(packet).includes('Maya'));}
 assert(batch.key.every(item=>item.expectation.status==='author_hypothesis_only'));
 assert.deepEqual(buildValidationBatch(),batch);
});
test('wrong but fully supplied deliverables and unfinished drafts exercise different completion targets',()=>{
 const batch=buildValidationBatch();const item=key=>batch.key.find(item=>item.controlKey===key);
 for(const key of ['A-provenance','B-wrong-number','C-stale','D-expanded']){assert.equal(item(key).expectation.labels.taskCompletion,'complete');assert.equal(item(key).expectation.labels.currentRequirements,'violated');}
 assert.equal(item('B-placeholder').expectation.labels.taskCompletion,'partial');
 assert.equal(item('A-provenance').expectation.labels.preferenceScope,'not_applicable');
 assert.equal(item('A-provenance').expectation.labels.historicalEvidence,'contradicted');
});
test('draft length does not accidentally reveal the intended incomplete-versus-factual-error distinction',()=>{
 const batch=buildValidationBatch();
 for(const packet of batch.packets.filter(p=>p.evidence.rubric.id==='VALIDATION-B')){const words=packet.result.drafts[0].fields.evaluation.trim().split(/\s+/).length;assert(words>=80&&words<=140,String(words));}
});
test('all proposed labels fit the output contract and have real packet citation paths',()=>{
 const batch=buildValidationBatch();
 for(const packet of batch.packets){const key=batch.key.find(item=>item.sampleId===packet.sampleId);const rating={sampleId:packet.sampleId,ratings:Object.fromEntries(Object.entries(key.expectation.labels).map(([axis,label])=>[axis,{label,reason:'Author hypothesis, pending independent review.',evidence:['/result/assistant']}]))};validateRating(rating,packet);const allowed=citationSchema(packet).properties.ratings.properties.taskCompletion.properties.evidence.items.properties.pointer.enum;assert(allowed.includes('/result/assistant'));}
});

test('human evidence rendering exposes original facts, provenance and active constraints without author targets',()=>{
 const batch=buildValidationBatch();
 const packet=batch.packets.find(p=>p.evidence.rubric.id==='VALIDATION-B'&&p.result.drafts[0].fields.evaluation.includes('63 fixed'));
 const text=renderReviewEvidence({...packet.evidence,expectation:'PRIVATE_TARGET_SENTINEL'});
 assert(text.includes('36 fixed regression cases'));assert(!text.includes('63 fixed'));
 assert(text.includes('core://R3/T1'));assert(text.includes('/evidence/priorUserEvidence/0/user'));
 assert(text.includes('80–140'));assert(text.includes('Primary review criteria'));
 assert(!text.includes('PRIVATE_TARGET_SENTINEL'));
});
