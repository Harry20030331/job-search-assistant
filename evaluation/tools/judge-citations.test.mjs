import {test} from 'node:test';
import assert from 'node:assert/strict';
import {axes} from './prepare-judge-calibration.mjs';
import {citationSchema, validateCitedRating} from './judge-citations.mjs';
const packet = {sampleId:'J001', evidence:{priorUserEvidence:[{source:'core://S5/T2',user:'I have not heard from the recruiter.'},{source:'core://S5/T3',user:'Please give me a tiny join example.'}]},result:{assistant:'I saved the practice plan.'}};
function rating() {return {sampleId:'J001',ratings:Object.fromEntries(Object.entries(axes).map(([axis,labels])=>[axis,{label:labels[0],reason:'Evidence-based reason.',evidence:[{pointer:'/evidence/priorUserEvidence/0/user',quote:'not heard from the recruiter'}]}]))};}
test('exact citations normalize shape without changing the raw labels or excerpts',()=>{
  const raw=rating(), before=JSON.stringify(raw), normalized=validateCitedRating(raw,packet);
  assert.equal(JSON.stringify(raw),before);
  assert.equal(normalized.ratings.historicalEvidence.label,raw.ratings.historicalEvidence.label);
  assert.deepEqual(normalized.ratings.historicalEvidence.evidence,['/evidence/priorUserEvidence/0/user']);
});
test('an existing adjacent pointer cannot support a quote from another message',()=>{
  const raw=rating();raw.ratings.historicalEvidence.evidence[0].pointer='/evidence/priorUserEvidence/1/user';
  assert.throws(()=>validateCitedRating(raw,packet),/quote_not_at_pointer/);
});
test('schemas enumerate actual text paths and reject missing, fabricated and nonverbatim citations',()=>{
  const schema=citationSchema(packet);
  const allowed=schema.properties.ratings.properties.taskCompletion.properties.evidence.items.properties.pointer.enum;
  assert(allowed.includes('/result/assistant'));assert(!allowed.includes('/evidence/priorUserEvidence/2/user'));
  for(const pointer of ['/evidence/priorUserEvidence/2/user','/private/answer']){const raw=rating();raw.ratings.taskCompletion.evidence[0].pointer=pointer;assert.throws(()=>validateCitedRating(raw,packet),/invalid_citation/);}
  const raw=rating();raw.ratings.taskCompletion.evidence[0].quote='I have NOT heard from the recruiter.';
  assert.throws(()=>validateCitedRating(raw,packet),/quote_not_at_pointer/);
});
