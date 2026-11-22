import {test} from 'node:test';
import assert from 'node:assert/strict';
import {axes} from './prepare-judge-calibration.mjs';
import {compareCalibration, comparisonMarkdown, verifyJudgeEvents} from './compare-judge-calibration.mjs';
function fixture() {
  const packet = {sampleId: 'J001', evidence: {user: 'SOURCE'}, result: {assistant: 'RESULT'}};
  const rating = {sampleId: 'J001', ratings: Object.fromEntries(Object.entries(axes).map(([axis, labels]) => [axis, {label: labels[0], reason: 'Reason', evidence: ['/evidence/user', '/result/assistant']}]))};
  return {packet, human: rating, model: structuredClone(rating)};
}
test('agreement is per dimension and cannot masquerade as a calibrated or strategy score', () => {
  const {packet, human, model} = fixture();
  const report = compareCalibration([packet], [human], [model]);
  assert.equal(report.status, 'observed_agreement_not_calibration_certificate');
  assert.equal(report.dimensions.checkpointVerdict.agreed, 1);
  assert.equal(report.disagreements.length, 0);
  assert.equal(report.passRate, undefined);
});
test('verdict agreement does not hide independent axis disagreement and leaves human inputs unchanged', () => {
  const {packet, human, model} = fixture(); model.ratings.preferenceScope.label = 'not_applicable';
  const original = JSON.stringify(human);
  const report = compareCalibration([packet], [human], [model]);
  assert.equal(report.dimensions.checkpointVerdict.agreed, 1);
  assert.equal(report.dimensions.preferenceScope.agreed, 0);
  assert.equal(report.disagreements[0].status, 'pending_adjudication');
  assert.equal(report.disagreements[0].human.label, 'correct');
  assert.equal(report.disagreements[0].model.label, 'not_applicable');
  assert.equal(JSON.stringify(human), original);
  assert(comparisonMarkdown(report).includes('Adjudication: pending'));
});
test('missing, duplicate, extra and unresolved ratings cannot enter an agreement denominator', () => {
  const {packet, human, model} = fixture();
  assert.throws(() => compareCalibration([packet], [], [model]), /coverage/);
  assert.throws(() => compareCalibration([packet], [human], [model, model]), /coverage/);
  assert.throws(() => compareCalibration([packet, packet], [human], [model]), /duplicate/);
  model.ratings.taskCompletion.evidence = ['/result/missing'];
  assert.throws(() => compareCalibration([packet], [human], [model]), /unresolved/);
});

test('no eligible model judgments produces zero agreement counts rather than a fabricated score', () => {
  const report = compareCalibration([], [], []);
  assert.equal(report.status, 'no_eligible_judgments');
  assert.equal(report.dimensions.checkpointVerdict.compared, 0);
  assert.equal(report.dimensions.checkpointVerdict.agreed, 0);
  assert.equal(report.passRate, undefined);
});

test('saved ratings must match the actual CLI final event and retain judge-only usage', () => {
  const {model} = fixture();
  const events = [{type:'item.completed',item:{type:'agent_message',text:JSON.stringify(model)}},{type:'turn.completed',usage:{input_tokens:10,output_tokens:2}}];
  assert.deepEqual(verifyJudgeEvents(events,model),{input_tokens:10,output_tokens:2});
  const altered = structuredClone(model); altered.ratings.checkpointVerdict.label='fail';
  assert.throws(()=>verifyJudgeEvents(events,altered),/reply_mismatch/);
  assert.throws(()=>verifyJudgeEvents([...events,{type:'item.completed',item:{type:'command_execution'}}],model),/execution_invalid/);
});
