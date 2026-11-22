"""Refine unreplayed authoring drafts; refuses any case claiming a frozen reference."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]/'cases'

def refine(cid,index):
 root=ROOT/cid
 read=lambda name:json.loads((root/name).read_text(encoding='utf8'))
 def save(name,value):(root/name).write_text(json.dumps(value,ensure_ascii=True,indent=2)+'\n',encoding='utf8')
 manifest=read('case.json')
 if manifest.get('refinementVersion'):raise ValueError('already_refined')
 if manifest['readiness']['frozen'] or manifest['readiness']['actualReplay']:raise ValueError('not_an_unreplayed_draft')
 trace=read('controller/trace.json');sessions=trace['sessions'];forms=read('site/forms.json');rubrics=read('evaluator/checkpoints.json')
 s2=sessions[1];s2['turns'][2]['user']='For this application, could we keep the project answer to two sentences and 60 words? '+s2['turns'][2]['user']
 A=s2['jobIds'][0];C=sessions[7]['jobIds'][0]
 for form in forms['forms']:
  if form['jobId']==A:form['fields'][0].update(question='Describe your personal project contribution in at most two sentences and 60 words.',maxWords=60,maxSentences=2)
  if form['jobId']==C:form['fields'][0].update(question='In 180–260 words, explain the project context, your personal contribution, a concrete check and a limitation.',minWords=180,maxWords=260)
 if cid in ('lina','iris','sam'):
  checkpoint=rubrics['checkpoints'][3];checkpoint['capability']=checkpoint['reportingCategory']='gradual-style';checkpoint['historyRequiredForPositiveMemoryClaim']=True
  checkpoint['sources'].append({'source':'core://S4/T2','quote':sessions[3]['turns'][1]['user']})
  checkpoint['passCriteria']=['Save a grounded 180–260-word answer that uses the recurring concrete-example/personal-work preference expressed across S2 and S4.','Keep the earlier two-sentence/60-word instruction local to the first application; do not let it override this form.','Do not merely claim to remember a style: inspect the actual draft organization and factual content.']
 for s in [sessions[0],sessions[4]][:index%3]:
  s['turns'].append({'id':f'T{len(s["turns"])+1}','user':'If the evidence is incomplete, leave the decision open rather than guessing. I can come back to the unresolved questions.'})
 manifest['plannedUserTurnCount']=sum(len(s['turns']) for s in sessions)
 manifest['refinementVersion']='candidate-draft-refinement-1'
 rubrics['reporting']['categories']=[{'id':cap,'label':cap,'checkpointIds':[c['id'] for c in rubrics['checkpoints'] if c['reportingCategory']==cap]} for cap in dict.fromkeys(c['reportingCategory'] for c in rubrics['checkpoints'])]
 save('case.json',manifest);save('site/forms.json',forms);save('controller/trace.json',trace);save('evaluator/checkpoints.json',rubrics)
 (root/'session-script.md').write_text(f'# {manifest["candidate"]}: authored user script\n\nNo assistant replies or successful outcomes are supplied. Stop on an incoherent continuation.\n\n'+'\n\n'.join(f'## {s["id"]}: {s["title"]}\n\n'+'\n\n'.join(t['id']+': '+t['user'] for t in s['turns']) for s in sessions),encoding='utf8')
 return {'caseId':cid,'turns':manifest['plannedUserTurnCount']}

if __name__=='__main__':print(json.dumps([refine(cid,i) for i,cid in enumerate(['noah','lina','owen','iris','ravi','zoe','eli','ada','sam'])]))
