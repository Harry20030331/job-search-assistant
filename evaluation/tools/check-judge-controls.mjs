import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {compareCalibration, verifyJudgeEvents} from './compare-judge-calibration.mjs';
import {citationSchema, validateCitedRating} from './judge-citations.mjs';
import {axes} from './prepare-judge-calibration.mjs';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** These targets are authored test hypotheses, never independent human gold. */
export function compareControlTargets(packets, keys, modelRatings) {
 const expected=packets.map(packet=>{
  const matches=keys.filter(key=>key.sampleId===packet.sampleId);
  if(matches.length!==1||matches[0].expectation.status!=='author_hypothesis_only')throw Error('unique_author_hypothesis_required');
  const labels=matches[0].expectation.labels;
  if(!labels||Object.keys(labels).sort().join()!==Object.keys(axes).sort().join())throw Error('all_target_dimensions_required');
  return {sampleId:packet.sampleId,ratings:Object.fromEntries(Object.entries(labels).map(([axis,label])=>[axis,{label,reason:matches[0].expectation.reason,evidence:['/result/assistant']}]))};
 });
 const comparison=compareCalibration(packets,expected,modelRatings);
 return {status:'authored_control_targets_checked_not_human_calibration',eligibleControls:packets.length,dimensions:Object.fromEntries(Object.entries(comparison.dimensions).map(([axis,value])=>{const {humanUncertain,...rest}=value;return [axis,{...rest,expectedUncertain:humanUncertain}];})),samples:comparison.samples.map(item=>({sampleId:item.sampleId,expectedVerdict:item.humanVerdict,modelVerdict:item.modelVerdict,differingAxes:item.differingAxes})),disagreements:comparison.disagreements.map(item=>({sampleId:item.sampleId,axis:item.axis,expected:item.human,model:item.model,status:'requires_review_against_source'})),limits:['All targets are author hypotheses; no new independent human labels exist.','Newly authored controls after policy clarification are not a held-out benchmark or a new candidate trajectory.','This is verifier development, not an official strategy score or general judge accuracy.']};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const flags=new Map(),args=process.argv.slice(2);
 for(let i=0;i<args.length;i+=2){if(!['--batch','--model','--output'].includes(args[i])||!args[i+1]||flags.has(args[i]))throw Error('invalid_arguments');flags.set(args[i],resolve(args[i+1]));}
 if(flags.size!==3)throw Error('required: --batch --model --output');
 const read=async path=>JSON.parse(await readFile(path,'utf8'));
 const batch=flags.get('--batch'),modelRoot=flags.get('--model');
 const manifest=await read(join(batch,'manifest.json')),config=await read(join(modelRoot,'run-config.json'));
 const key=await read(join(batch,'private/author-key.json'));
 if(JSON.stringify([...config.samples].sort())!==JSON.stringify([...manifest.humanBatch].sort())||config.evidenceFormat!=='quoted-v2'||config.humanLabelsSupplied||config.authorKeySupplied)throw Error('model_configuration_mismatch');
 const packets=[],ratings=[],excluded=[],invocations=[];
 for(const sampleId of manifest.humanBatch){
  const entry=manifest.samples.find(item=>item.sampleId===sampleId),packet=await read(join(batch,entry.filename));
  if(hash(packet)!==entry.sha256)throw Error('packet_hash_mismatch');
  const invocation=await read(join(modelRoot,sampleId+'-invocation.json'));
  if(invocation.sampleId!==sampleId||invocation.inputHash!==entry.sha256||invocation.schemaHash!==hash(citationSchema(packet))||hash(await read(join(modelRoot,sampleId+'-input.json')))!==entry.sha256)throw Error('judge_provenance_mismatch');
  invocations.push(invocation);
  if(invocation.validation!=='passed'||invocation.code!==0||invocation.timedOut||invocation.observedToolItems.length){excluded.push({sampleId,error:invocation.error??'invalid_execution'});continue;}
  const raw=await read(join(modelRoot,sampleId+'-result.json'));
  const events=(await readFile(join(modelRoot,sampleId+'-events.jsonl'),'utf8')).split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
  if(hash(verifyJudgeEvents(events,raw))!==hash(invocation.usage))throw Error('usage_event_mismatch');
  packets.push(packet);ratings.push(validateCitedRating(raw,packet));
 }
 const report=compareControlTargets(packets,key.samples,ratings);
 report.attemptedControls=manifest.humanBatch.length;report.excluded=excluded;
 report.provenance={batch,modelRoot,ratingPolicyVersions:config.ratingPolicyVersions,model:config.model,reasoningEffort:config.reasoningEffort,invocations:invocations.map(item=>({sampleId:item.sampleId,durationMs:item.durationMs,usage:item.usage})),usageScope:'Judge calls only, not actor or memory maintenance.'};
 const output=flags.get('--output');await mkdir(output);
 await writeFile(join(output,'control-check.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 const markdown=`# Authored verifier control check\n\nThese comparisons use author hypotheses, not independent human labels. Do not report them as benchmark or judge accuracy.\n\nAttempted: ${report.attemptedControls}; eligible: ${report.eligibleControls}; excluded: ${excluded.length}.\n\n| Dimension | Target agreement |\n| --- | --- |\n${Object.entries(report.dimensions).map(([axis,value])=>`| ${axis} | ${value.agreed}/${value.compared} |`).join('\n')}\n\n| Sample | Proposed verdict | Judge verdict | Differing dimensions |\n| --- | --- | --- | --- |\n${report.samples.map(item=>`| ${item.sampleId} | ${item.expectedVerdict} | ${item.modelVerdict} | ${item.differingAxes.join(', ')||'None'} |`).join('\n')}\n\n${report.disagreements.map(item=>`## ${item.sampleId}: ${item.axis}\n\nProposed: ${item.expected.label}; judge: ${item.model.label}.\n\nTarget rationale: ${item.expected.reason}\n\nJudge rationale: ${item.model.reason}\n\nReview the source before changing either label.\n`).join('\n')}`;
 await writeFile(join(output,'REVIEW.md'),markdown,{flag:'wx'});
 console.log(JSON.stringify({output,attempted:report.attemptedControls,eligible:report.eligibleControls,excluded:excluded.length,verdictTargetAgreement:report.dimensions.checkpointVerdict.agreed,differingAxisLabels:report.disagreements.length,status:report.status}));
}
