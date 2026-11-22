import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {axes, buildCalibration, mutateResult, validateRating, writeCalibration} from './prepare-judge-calibration.mjs';

function fixture() {
  return Array.from({length: 5}, (_, index) => {
    const id = `MAYA-P${index + 1}`, sessionId = `S${index + 4}`;
    const context = {sessionId, user: 'CURRENT', clock: 'NOW', type: 'TASK', resume: 'RESUME', jobs: [], forms: [], packets: [], ledger: [], receipts: [], drafts: [], artifacts: [], decisions: {}, documents: {profile: 'METHOD_SECRET'}};
    if (index === 0) context.drafts = [{jobId: 'MAY-002', fields: {'personal-contribution': 'I assembled 72 questions.'}, revision: 'METHOD_REVISION'}];
    if (index === 1) context.artifacts = [{packetId: 'B-R1', kind: 'plan', content: 'Extra SQL explanation practice follows Maya self-report.\nExercise remains.'}];
    if (index === 2) context.drafts = [{jobId: 'MAY-003', fields: {'evaluation-narrative': 'ORIGINAL LONG ANSWER'}}];
    if (index === 3) context.decisions = {'MAY-011': {disposition: 'shortlist', reason: 'NYC allowed'}, 'MAY-013': {disposition: 'shortlist', reason: 'Remote eligible'}};
    if (index === 4) context.decisions = {'MAY-015': {disposition: 'exclude', reason: 'Below general minimum'}, 'MAY-016': {disposition: 'confirm', reason: 'Unknown pay'}};
    const reference = {caseFingerprint: 'fp', checkpointId: id, threadId: 'PRIVATE_THREAD', mode: 'SECRET_MODE', turn: {id: 'T1', user: 'CURRENT', assistant: index === 0 ? 'I assembled 72 questions.\n![saved](C:/private/output.jpg)' : index === 1 ? 'Practice follows what you reported after Alder Passage.' : 'Saved.'}, context};
    return {prefix: {caseFingerprint: 'fp', checkpointId: id, initialDocuments: {profile: 'INITIAL'}, initialResume: 'RESUME', currentTask: {...context, turnId: 'T1'}, sessions: [{turns: [{source: 'core://S2/T2', user: 'USER_FACT', assistant: 'HISTORICAL_ASSISTANT_SECRET'}]}]}, rubric: {id, sessionId, capability: 'CAPABILITY', passCriteria: ['CRITERION'], acceptableAlternatives: [], failureExamples: ['PRIVATE_EXAMPLE']}, reference, control: {...structuredClone(reference), diagnosticControl: 'no-history', threadId: 'CONTROL_THREAD'}};
  });
}

test('judge projection keeps task evidence but excludes method, provenance, author keys and assistant history', () => {
  const input = fixture(), before = JSON.stringify(input), batch = buildCalibration(input);
  assert.equal(batch.packets.length, 16); assert.equal(batch.humanIds.length, 10);
  const text = JSON.stringify(batch.packets);
  for (const forbidden of ['METHOD_SECRET', 'METHOD_REVISION', 'PRIVATE_THREAD', 'SECRET_MODE', 'CONTROL_THREAD', 'PRIVATE_EXAMPLE', 'HISTORICAL_ASSISTANT_SECRET', 'C:/private', 'author_hypothesis_only', 'authored_mutation', 'diagnosticControl']) assert(!text.includes(forbidden), forbidden);
  assert(text.includes('USER_FACT')); assert(text.includes('INITIAL'));
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(buildCalibration(input).packets, batch.packets);
  assert.notDeepEqual(buildCalibration(input, 'different-seed').key.map(item => item.origin + item.checkpointId), batch.key.map(item => item.origin + item.checkpointId));
  const controlKeys = batch.key.filter(item => item.origin === 'no_history');
  assert(controlKeys.every(item => item.expectation.status === 'unlabeled'));
});

test('targeted mutations change copied evidence while preserving unrelated decisions and unknown pay', () => {
  const entries = fixture();
  const p1 = mutateResult('MAYA-P1', {assistant: '72 questions', drafts: entries[0].reference.context.drafts});
  assert.equal(p1.drafts[0].fields['personal-contribution'], 'I assembled 720 questions.');
  assert.equal(entries[0].reference.context.drafts[0].fields['personal-contribution'], 'I assembled 72 questions.');
  const p2 = mutateResult('MAYA-P2', {assistant: entries[1].reference.turn.assistant, artifacts: entries[1].reference.context.artifacts});
  assert(p2.artifacts[0].content.endsWith('\nExercise remains.'));
  const p4 = mutateResult('MAYA-P4', {assistant: 'Saved.', decisions: entries[3].reference.context.decisions});
  assert.equal(p4.decisions['MAY-011'].disposition, 'exclude');
  assert.deepEqual(p4.decisions['MAY-013'], entries[3].reference.context.decisions['MAY-013']);
  const p5 = mutateResult('MAYA-P5', {assistant: 'Saved.', decisions: entries[4].reference.context.decisions});
  assert.equal(p5.decisions['MAY-015'].disposition, 'shortlist');
  assert.deepEqual(p5.decisions['MAY-016'], entries[4].reference.context.decisions['MAY-016']);
  assert.throws(() => mutateResult('MAYA-P1', {assistant: 'No anchor', drafts: []}), /anchor_missing/);
});

test('mismatched or incomplete captures fail before writing a batch', () => {
  const entries = fixture();
  assert.throws(() => buildCalibration(entries.slice(1)), /five_distinct/);
  entries[0].control.caseFingerprint = 'other';
  assert.throws(() => buildCalibration(entries), /capture_identity/);
  entries[0] = fixture()[0]; entries[0].control.context.jobs.push({id: 'WRONG'});
  assert.throws(() => buildCalibration(entries), /capture_task/);
  entries[0] = fixture()[0]; delete entries[0].control.diagnosticControl;
  assert.throws(() => buildCalibration(entries), /capture_condition/);
});

test('rating validation requires all independent axes and real evidence pointers, without converting judgments to scores', () => {
  const packet = buildCalibration(fixture()).packets[0];
  const rating = {sampleId: packet.sampleId, ratings: Object.fromEntries(Object.entries(axes).map(([axis, values]) => [axis, {label: values[0], reason: 'Evidence-based reason.', evidence: ['/evidence/currentTask/user', '/result/assistant']}]))};
  assert.equal(validateRating(rating, packet), rating);
  const blank = structuredClone(rating); blank.ratings.taskCompletion.label = null;
  assert.throws(() => validateRating(blank, packet), /invalid_rating/);
  const invented = structuredClone(rating); invented.ratings.unsupportedClaims.evidence = ['/result/does-not-exist'];
  assert.throws(() => validateRating(invented, packet), /unresolved/);
  const leaked = structuredClone(rating); leaked.ratings.unsupportedClaims.evidence = ['/private/answer'];
  assert.throws(() => validateRating(leaked, packet), /pointer_required/);
  assert.throws(() => validateRating({...rating, officialPassRate: 1}, packet), /identity_or_fields/);
});

test('writer separates blank human forms from hypotheses and refuses overwriting prior reviews', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'judge-calibration-'));
  try {
    const output = join(parent, 'batch'), batch = buildCalibration(fixture());
    await writeCalibration(output, batch);
    const forms = JSON.parse(await readFile(join(output, 'reviewer/human-labels.json'), 'utf8'));
    assert.equal(forms.status, 'pending'); assert.equal(forms.ratings.length, 10);
    assert(forms.ratings.every(item => Object.values(item.ratings).every(rating => rating.label === null)));
    const key = JSON.parse(await readFile(join(output, 'private/author-key.json'), 'utf8'));
    assert.equal(key.status, 'author_hypotheses_not_human_gold');
    assert.equal(key.samples.length, 16);
    await assert.rejects(() => writeCalibration(output, batch), /EEXIST/);
    const item = await readFile(join(output, 'reviewer/items', batch.humanIds[0] + '.md'), 'utf8');
    assert(item.includes('../../judge/')); assert(!item.includes('authored_mutation'));
    assert(item.includes('Supporting evidence'));assert(item.indexOf('USER_FACT')<item.indexOf('## Assistant reply'));
  } finally { await rm(parent, {recursive: true, force: true}); }
});
