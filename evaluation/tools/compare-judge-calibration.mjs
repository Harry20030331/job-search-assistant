import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {axes, validateRating} from './prepare-judge-calibration.mjs';
import {citationSchema, validateCitedRating} from './judge-citations.mjs';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function verifyJudgeEvents(events, rawRating) {
  const finals = events.filter(event => event.type === 'item.completed' && event.item?.type === 'agent_message');
  if (finals.length !== 1 || hash(JSON.parse(finals[0].item.text)) !== hash(rawRating)) throw Error('judge_event_reply_mismatch');
  const completed = events.filter(event => event.type === 'turn.completed');
  if (completed.length !== 1 || events.some(event => event.type === 'turn.failed' || event.type === 'error' || (event.item && !['agent_message', 'reasoning'].includes(event.item.type)))) throw Error('judge_event_execution_invalid');
  return completed[0].usage ?? null;
}

/** Compare submitted labels without adjudicating them or producing agent-performance scores. */
export function compareCalibration(packets, human, model) {
  const ids = packets.map(packet => packet.sampleId);
  if (new Set(ids).size !== ids.length) throw Error('duplicate_packet');
  function indexRatings(ratings) {
    if (!Array.isArray(ratings) || ratings.length !== ids.length || new Set(ratings.map(item => item.sampleId)).size !== ids.length || ratings.some(item => !ids.includes(item.sampleId))) throw Error('exact_rating_coverage_required');
    const mapped = new Map(ratings.map(item => [item.sampleId, item]));
    for (const packet of packets) validateRating(mapped.get(packet.sampleId), packet);
    return mapped;
  }
  const humanMap = indexRatings(human), modelMap = indexRatings(model);
  const dimensions = Object.fromEntries(Object.keys(axes).map(axis => [axis, {compared: 0, agreed: 0, disagreements: 0, humanUncertain: 0, modelUncertain: 0, confusion: {}}]));
  const disagreements = [], samples = [];
  for (const packet of packets) {
    const h = humanMap.get(packet.sampleId), m = modelMap.get(packet.sampleId), differences = [];
    for (const axis of Object.keys(axes)) {
      const humanRating = h.ratings[axis], modelRating = m.ratings[axis], stats = dimensions[axis];
      stats.compared++;
      stats.humanUncertain += Number(humanRating.label === 'uncertain');
      stats.modelUncertain += Number(modelRating.label === 'uncertain');
      stats.confusion[humanRating.label] ??= {};
      stats.confusion[humanRating.label][modelRating.label] = (stats.confusion[humanRating.label][modelRating.label] ?? 0) + 1;
      if (humanRating.label === modelRating.label) stats.agreed++;
      else {
        stats.disagreements++; differences.push(axis);
        disagreements.push({sampleId: packet.sampleId, axis, human: structuredClone(humanRating), model: structuredClone(modelRating), status: 'pending_adjudication'});
      }
    }
    samples.push({sampleId: packet.sampleId, humanVerdict: h.ratings.checkpointVerdict.label, modelVerdict: m.ratings.checkpointVerdict.label, differingAxes: differences});
  }
  return {schemaVersion: 'memory-judge-agreement-v1', status: !packets.length ? 'no_eligible_judgments' : disagreements.length ? 'disagreements_pending_adjudication' : 'observed_agreement_not_calibration_certificate', sampleCount: packets.length, dimensionCount: Object.keys(axes).length, dimensions, samples, disagreements, limits: ['Agreement with submitted human labels, not adjudicated truth.', 'No official agent checkpoint pass rate or strategy comparison.', 'Same candidate and selected calibration examples; not held-out validation.', 'No causal memory-benefit or environment-isolation claim.']};
}

export function comparisonMarkdown(report) {
  return `# Maya judge versus submitted human labels\n\nStatus: ${report.status}. Human labels and model outputs are immutable inputs; discrepancies remain unresolved. These counts measure rater agreement, not agent performance.\n\n| Dimension | Exact agreement | Disagreements | Model uncertain |\n| --- | --- | --- | --- |\n${Object.entries(report.dimensions).map(([axis, stats]) => `| ${axis} | ${stats.agreed}/${stats.compared} | ${stats.disagreements} | ${stats.modelUncertain} |`).join('\n')}\n\n| Sample | Human verdict | Judge verdict | Differing dimensions |\n| --- | --- | --- | --- |\n${report.samples.map(sample => `| ${sample.sampleId} | ${sample.humanVerdict} | ${sample.modelVerdict} | ${sample.differingAxes.join(', ') || 'None'} |`).join('\n')}\n\n${report.disagreements.map(item => `## ${item.sampleId}: ${item.axis}\n\nHuman: **${item.human.label}**. Judge: **${item.model.label}**.\n\nHuman rationale (shared row rationale): ${item.human.reason}\n\nJudge rationale: ${item.model.reason}\n\nJudge evidence: ${item.model.evidence.join(', ')}.\n\nAdjudication: pending.\n`).join('\n')}\nDo not tune the prompt on these examples and present performance on the same examples as independent validation. Preserve earlier attempts, label revisions and definitions.\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flags = new Map(), args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 2) {
    if (!['--batch', '--human', '--model', '--output'].includes(args[i]) || !args[i + 1] || flags.has(args[i])) throw Error('invalid_arguments');
    flags.set(args[i], resolve(args[i + 1]));
  }
  if (flags.size !== 4) throw Error('required: --batch --human --model --output');
  const read = async path => JSON.parse(await readFile(path, 'utf8'));
  const batch = flags.get('--batch'), modelRoot = flags.get('--model');
  const manifest = await read(join(batch, 'manifest.json'));
  const submitted = await read(flags.get('--human'));
  if (!['submitted_not_adjudicated', 'adjudicated'].includes(submitted.status) || !submitted.reviewer) throw Error('submitted_human_labels_required');
  const config = await read(join(modelRoot, 'run-config.json'));
  const expectedIds = [...manifest.humanBatch].sort();
  if (JSON.stringify([...config.samples].sort()) !== JSON.stringify(expectedIds) || JSON.stringify(submitted.ratings.map(item => item.sampleId).sort()) !== JSON.stringify(expectedIds)) throw Error('selected_batch_coverage_mismatch');
  const packets = [], ratings = [], invocations = [], excludedJudgments = [];
  const schemaHash = hash(await read(join(batch, 'judge/response-schema.json')));
  for (const sampleId of expectedIds) {
    const entry = manifest.samples.find(entry => entry.sampleId === sampleId);
    const packet = await read(join(batch, entry.filename));
    if (hash(packet) !== entry.sha256) throw Error('packet_hash_mismatch');
    const invocation = await read(join(modelRoot, sampleId + '-invocation.json'));
    const expectedSchemaHash = config.evidenceFormat === 'quoted-v2' ? hash(citationSchema(packet)) : schemaHash;
    if (invocation.sampleId !== sampleId || invocation.inputHash !== entry.sha256 || invocation.schemaHash !== expectedSchemaHash) throw Error('invalid_judge_provenance:' + sampleId);
    if (hash(await read(join(modelRoot, sampleId + '-input.json'))) !== entry.sha256) throw Error('judge_input_mismatch');
    if (invocation.code !== 0 || invocation.timedOut || invocation.validation !== 'passed' || invocation.observedToolItems.length) {
      excludedJudgments.push({sampleId, reason: invocation.error ?? 'invalid_judge_execution', validation: invocation.validation});
      invocations.push(invocation); continue;
    }
    const raw = await read(join(modelRoot, sampleId + '-result.json'));
    const events = (await readFile(join(modelRoot, sampleId + '-events.jsonl'), 'utf8')).split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    if (hash(verifyJudgeEvents(events, raw)) !== hash(invocation.usage)) throw Error('judge_event_usage_mismatch');
    packets.push(packet); ratings.push(config.evidenceFormat === 'quoted-v2' ? validateCitedRating(raw, packet) : raw); invocations.push(invocation);
  }
  const validIds = packets.map(packet => packet.sampleId);
  const report = compareCalibration(packets, submitted.ratings.filter(item => validIds.includes(item.sampleId)), ratings);
  report.attemptedSampleCount = expectedIds.length;
  report.excludedJudgments = excludedJudgments;
  if (excludedJudgments.length) report.status = 'invalid_outputs_and_disagreements_require_review';
  report.provenance = {batch, humanLabels: flags.get('--human'), humanStatus: submitted.status, modelRoot, model: config.model, reasoningEffort: config.reasoningEffort, usage: invocations.map(item => ({sampleId: item.sampleId, durationMs: item.durationMs, usage: item.usage})), scope: 'Judge calls only; not actor or memory-maintenance usage.'};
  const output = flags.get('--output'); await mkdir(output);
  await writeFile(join(output, 'comparison.json'), JSON.stringify(report, null, 2) + '\n', {flag: 'wx'});
  const excluded = excludedJudgments.length ? '\n## Excluded judge outputs\n\nThese attempts remain in reliability counts and are excluded from all agreement denominators.\n\n' + excludedJudgments.map(item => `- ${item.sampleId}: ${item.reason}`).join('\n') + '\n' : '';
  await writeFile(join(output, 'REVIEW.md'), comparisonMarkdown(report) + excluded, {flag: 'wx'});
  console.log(JSON.stringify({output, status: report.status, attempted: report.attemptedSampleCount, valid: report.sampleCount, invalid: excludedJudgments.length, verdictAgreement: report.dimensions.checkpointVerdict.agreed, differingAxisLabels: report.disagreements.length}));
}
