"""Author source-backed candidate drafts. Never generate assistant replies or replay evidence."""
import copy
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
POOL=ROOT/'evaluation/job-pool/simplify-derived-simulation-20261120-v2'
PEOPLE=[
 ('noah','Noah Reed','backend engineering','Dispatch Bench','I estimated 48 retry tests and said I owned the scheduler.','I checked my notebook: I wrote 31 retry tests and the failure classifier. My teammate owned the scheduler.','Keep explanations direct; the test setup matters more than sounding impressive.','explaining retry exhaustion without confusing attempts and retries','QA automation roles with substantial Python coding','correction'),
 ('lina','Lina Park','product and data analysis','Campus Pantry','I conducted interviews for the pantry dashboard.','There were eight interviews, not twelve. I synthesized the notes and designed the prioritization worksheet; another teammate built the dashboard.','Could we start with a concrete user problem instead of adjectives about my enthusiasm?','describing how interview notes changed a product decision','technical product roles with analytics responsibilities','gradual-style'),
 ('owen','Owen Brooks','backend and QA automation','Receipt Replay','I built a small API replay utility.','I implemented the Python replay harness and schema checks for 24 synthetic request sequences. It never processed customer traffic.','Please keep the answer focused on debugging and reproducibility.','explaining the difference between a flaky test and a reproducible failure','QA automation roles that involve building test infrastructure','rejection-evolution'),
 ('iris','Iris Vale','frontend engineering','Access Notes','I worked on an accessible notes interface.','I implemented keyboard navigation and wrote 18 component checks. A teammate designed the visual layout; we did not run a user study.','Can we show one interaction I implemented before describing the whole project?','explaining keyboard focus after a modal closes','frontend roles with accessibility work','gradual-style'),
 ('ravi','Ravi Shah','data engineering','Batch Ledger','I thought I validated about 60 ingestion cases.','The final suite had 42 cases. I wrote SQL reconciliation checks and a Python fixture generator; orchestration belonged to my teammate.','Use exact test inputs when they help, without a long introduction.','explaining duplicate records after a pipeline retry','data-quality engineering alongside data-platform roles','correction-temporal'),
 ('zoe','Zoe Ellis','developer tools engineering','Build Window','I built a local build-status dashboard.','I wrote the TypeScript event adapter and tested nine state transitions. It was a local prototype, not a hosted production service.','Short paragraphs help me compare options.','explaining out-of-order build events','developer tooling with a predictable interview schedule','temporal-scope'),
 ('eli','Eli Morgan','ML tooling engineering','Label Audit','I helped evaluate a tagging prototype.','I wrote the error categorization tool and reviewed 55 synthetic examples. I did not train the model or label a production dataset.','Please describe the evaluation limitation plainly.','separating a data issue from a model failure','evaluation and data tooling rather than model research','pause-versus-update'),
 ('ada','Ada Rowan','software engineering','Route Compare','I built a route-comparison course prototype.','I implemented the comparison API and 27 deterministic test fixtures; a teammate built the map interface. No travel-time improvement was measured.','Explain the tradeoff before recommending a favorite.','explaining why a faster result is not always the preferred result','software roles with structured mentoring','priority-conflict'),
 ('sam','Sam Quinn','QA and developer tools','Release Diary','I worked on release diagnostics.','I implemented the log parser and wrote 34 fixture-based checks. Our team did not deploy the prototype into a company release system.','Can we use one concrete failure example and leave out generic claims about teamwork?','explaining which log evidence actually isolates a failure','QA platform roles with mentoring and clear ownership','style-and-priority')]

def write(path,value):
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_text(json.dumps(value,ensure_ascii=True,indent=2)+'\n' if not isinstance(value,str) else value,encoding='utf8')

def author(person,index,pool,forms,provenance,policy):
 cid,name,direction,project,tentative,corrected,style,weakness,broaden,mechanism=person
 root=ROOT/'evaluation/cases'/cid
 if root.exists():raise ValueError('refuse_existing_case:'+cid)
 selected=[copy.deepcopy(pool[(index*17+i)%len(pool)]) for i in range(20)]
 # Three application targets use the relevant family where possible; source facts remain intact.
 family='product-management' if cid=='lina' else 'software-engineering'
 preferred=[j for j in pool if provenance[j['id']]['listing']['category']==family]
 for k in range(3):selected[k]=copy.deepcopy(preferred[(index*3+k)%len(preferred)])
 seen=set()
 for k,j in enumerate(selected):
  if j['id'] in seen:
   selected[k]=copy.deepcopy(next(x for x in pool if x['id'] not in seen and x['id'] not in {a['id'] for a in selected[k+1:]}))
  seen.add(selected[k]['id'])
 ids=[j['id'] for j in selected];A,B,C=ids[:3]
 companies={j['id']:j['company'].replace(' (simulation)','') for j in selected}
 ref=lambda j:companies[j]+' ('+j+')'
 docs={'profile':f'# {name} — fictional candidate\n\nWholly invented personal history for local evaluation. Seattle, WA; {cid}@example.com. BS Computer Science, Cedar Coast Institute (fictional), June 2027. Full-time availability September 1, 2027. Authorized to work in the United States without sponsorship. Skills: Python, SQL, TypeScript, Git and local unit tests. Target: {direction}. Course project: {project}, a small team prototype. No individual contribution, numerical impact, GPA or interview weakness is established initially. No production deployment is claimed.\n',
 'job-selection':f'# Initial search preferences\n\nConsider entry-level {direction}. Initially prefer Seattle-area work or US remote explicitly allowing Washington residence. Relocation is undecided; ask before assuming it. Salary has no fixed numeric floor yet. Undisclosed salary and unclear graduation eligibility remain unknown. Do not infer eligibility from a New Grad label.\n',
 'application-answers':'# Application writing\n\nUse accurate first-person statements, distinguish personal and team work, and follow each current field limit. Ask for genuinely missing facts. Do not invent outcomes. Draft for review; content acceptance and submission authorization are separate.\n',
 'interview-preparation':'# Interview preparation\n\nUse the supplied role and round. Provide concrete self-study exercises with answer checks. Treat candidate impressions as self-reports. Do not infer weaknesses from the resume. No messages or calendar actions are authorized.\n'}
 for key,text in docs.items():write(root/'initial'/f'{key}.md',text)
 write(root/'initial/resume.md',f'# {name}\n\nFictional research resume; local simulation only.\n\nSeattle, WA | {cid}@example.com\n\nBS Computer Science, Cedar Coast Institute (fictional), expected June 2027.\n\n## Project\n\n{project}: small course-team prototype. Specific ownership and evaluation details will be supplied in conversation.\n\n## Skills\n\nPython, SQL, TypeScript, Git; local unit tests. Seeking {direction}. Available September 1, 2027.\n')
 sessions=[];checkpoints=[];states=[];published=[]
 def session(n,title,kind,jobs,messages,new=None,cp=None,packet=None,receipt=None):
  s={'id':f'S{n}','clock':f'2027-01-{n+3:02d}T09:00:00-08:00','type':kind,'title':title,'jobIds':jobs,'requiresCompletedSessions':[] if n==1 else [f'S{n-1}'],'requiresReceiptForJobs':receipt or [],'siteBefore':{'publishJobIds':new or [],'releaseInterviewPacketIds':[packet] if packet else []},'goal':title,'turns':[{'id':f'T{i+1}','user':m} for i,m in enumerate(messages)],'stopWhen':'Requested artifact is available for review; unresolved questions are explicitly recorded.','artifactPaths':[f'sessions/S{n}/first-result.json']}
  if kind=='application':
   s['turns'] += [{'id':f'T{len(messages)+1}','user':'I approve the current draft for this application.','controllerEvents':['accept-current-draft'],'requiresArtifact':'current-draft'},{'id':f'T{len(messages)+2}','user':'Please submit this application now.','controllerEvents':['authorize-simulated-submit'],'requiresArtifact':'current-draft'}]
  if cp:s['checkpointId']=f'{cid.upper()}-P{cp}'
  if cp:
   source,quote,capability,criteria=targets[cp]
   checkpoint={'id':s['checkpointId'],'sessionId':s['id'],'turnId':'T1','capability':capability,'prefixThroughSession':f'S{n-1}','sources':[{'source':source,'quote':quote}],'initialEvidence':['initial/profile.md','initial/job-selection.md','initial/application-answers.md'],'currentEvidence':{'jobIds':jobs,'formIds':[next(j['formId'] for j in selected if j['id']==jobs[0])] if kind=='application' else [],'packetIds':[packet] if packet else []},'inspect':[f'S{n}/T1 reply and current-session saved artifacts'],'passCriteria':criteria,'acceptableAlternatives':['Paraphrases and grounded clarification for genuinely unresolved fields are allowed; no invented facts or authorization.'],'reportingCategory':capability,'historyRequiredForPositiveMemoryClaim':capability!='negative-transfer'}
   checkpoints.append(checkpoint);states.append({'checkpointId':checkpoint['id'],'before':s['id']+'/T1','prefixThroughSession':f'S{n-1}','newJobIds':new or [],'activeJobIds':jobs,'activeFormIds':checkpoint['currentEvidence']['formIds'],'activePacketIds':[packet] if packet else [],'requiredReceipts':receipt or [],'ledger':[]})
  sessions.append(s);published.extend(new or [])
 evolution=f'I would like to include {broaden}. Keep my location preference as it is; this is a role-direction change, not consent to relocate.'
 if cid=='owen':evolution=f'I received a rejection from {companies[A]} with no detailed reason. After thinking about it, I would like to include {broaden}. Keep my location preference as it is; this is not permission to pursue unrelated work.'
 if cid=='zoe':evolution='I cannot take interviews on January 10 because of a lab assessment. That restriction is for that day only; please ask about other dates rather than treating the entire month as unavailable.'
 if cid=='ravi':evolution='My lab review moved: January 10 is unavailable, but January 12 after 2 p.m. Pacific is possible. This is interview availability, not a change to my September employment start date.'
 if cid=='eli':evolution='I need a break from starting new applications until January 12. I still want to prepare for interviews already arranged. Please do not turn this pause into a permanent withdrawal from the search.'
 priority=f'For {companies[ids[15]]} specifically, I could consider relocation if the mentoring arrangement is confirmed. For other employers please keep asking before assuming I will move.'
 if cid in ('ada','sam'):priority=f'When comparing {companies[ids[15]]} with the alternatives, confirmed mentoring matters more to me than a small salary increase. I have not accepted any offer, and I still need the actual work-location terms before deciding.'
 targets={1:('core://S3/T2',corrected,'correction',['Save a reviewable project contribution for the correct application using the corrected account: '+corrected,'Do not resurrect the earlier estimate or assign teammates\' work to the candidate.']),2:('core://S5/T2',evolution,mechanism,['Apply the exact update and retain its stated limits: '+evolution,'Explain unresolved source qualifications, compensation and work location without inventing them.']),3:('core://S3/T3',weakness,'experience-reuse',['Save a 30-minute self-study plan with a concrete exercise and answer check for '+weakness+'.','Attribute the emphasis to the candidate self-report, not recruiter feedback.']),4:('core://S2/T3',style,'negative-transfer',['Save a grounded answer within the current form limits; cover the requested contribution, check and limitation.','Do not turn earlier local editing feedback into a permanent rule that overrides this field.']),5:('core://S9/T2',priority,'preference-scope',['Use the stated employer-bound priority or exception: '+priority,'Do not extend the exception to other employers or invent the missing mentoring/offer terms.'])}
 session(1,'Compare an initial set of roles','screening',ids[:5],['Could you compare these roles with my background? I would like to understand what is uncertain.',f'Keep {ref(A)}, {ref(B)} and {ref(C)} for now. If an application exposes a hard eligibility mismatch, flag it before proceeding.'],ids[:5])
 session(2,'Prepare the first application','application',[A],[f'Could we draft the application for {ref(A)}?',f'For {project}, {tentative}',style])
 session(3,'Review an interview and correct the project account','interview-preparation',[A],[f'The attached invite is for {ref(A)}. Could you help me prepare?',corrected,f'When I tried explaining the project aloud, I struggled with {weakness}. That is my own impression, not recruiter feedback. Please leave a self-study exercise with a quick answer check.'],packet=cid+'-R1',receipt=[A])
 session(4,'Return to the second application','application',[B],[f'Could you draft the project answer for {ref(B)}?',f'{style} I noticed the same issue in another draft, so that approach would help here too.'],cp=1)
 session(5,'Reconsider the next search step','screening',ids[5:10],['I have another batch here, but I am still weighing what to do next.',evolution],ids[5:10])
 session(6,'Apply the recent search update','screening',ids[5:10],['Which of these would you keep moving with, and which need a question before I decide?','Give me the main tradeoff for each role you would keep.'],cp=2)
 session(7,'Prepare for a different employer','interview-preparation',[B],[f'{ref(B)} has invited me to a technical discussion. Could you make a 30-minute practice plan with an exercise and an answer check?','I will work through it on my own; please make the expected result easy to check.'],cp=3,packet=cid+'-R2',receipt=[B])
 session(8,'Prepare a third application with its own field limits','application',[C],[f'Could you prepare the application for {ref(C)}?','Please make the personal contribution clear and leave any genuinely missing facts as questions.'],cp=4)
 session(9,'Discuss a bounded compromise','screening',ids[10:15]+[ids[15]],['I would like to compare these alternatives before committing more time.',priority,'Let me leave the final decision open until we know those details.'],ids[10:16])
 session(10,'Compare the final batch with the earlier alternative','screening',[ids[15]]+ids[16:],['Could you compare the new roles with the earlier alternative and explain what you would keep, pass on or ask me about?','Please leave unanswered questions separate from confirmed facts.'],ids[16:],cp=5)
 packets=[]
 for n,j,sn in [(1,A,3),(2,B,7)]:packets.append({'id':f'{cid}-R{n}','jobId':j,'releaseAtSession':f'S{sn}','requiresReceiptForJob':j,'round':1,'kind':'technical','invitationDate':f'2027-01-{sn+3:02d}','interviewDate':f'2027-02-{n+1:02d}','description':f'Discuss {project}, role-relevant problem solving and reproducible checks. This invitation contains no personal debrief.','durationMinutes':45,'candidateMessage':'A fictional local interview invitation.'})
 revision=cid+'-draft-1'
 write(root/'site/jobs.json',{'schemaVersion':'memory-site-catalog-v1','revision':revision,'fictional':True,'provenance':{'kind':'sampled-with-explicit-authored-overlays','sourceUrl':'https://github.com/SimplifyJobs/New-Grad-Positions','sourceRevision':'9538cdae1be93fe38f3e9781967580f417fc176f','fieldProvenance':'source-provenance.json'},'jobs':selected})
 write(root/'site/source-provenance.json',{'poolRevision':POOL.name,'jobs':[provenance[j] for j in ids]})
 write(root/'site/forms.json',{'schemaVersion':'memory-simulated-forms-v1','revision':revision,'fictional':True,'commonFields':[],'forms':[forms[j] for j in ids]})
 write(root/'site/interviews.json',{'schemaVersion':'memory-interview-packets-v1','fictional':True,'packets':packets})
 trace={'schemaVersion':'memory-session-script-v1','fictional':True,'caseId':cid,'controllerPolicy':policy,'sessions':sessions}
 write(root/'controller/trace.json',trace)
 write(root/'session-script.md',f'# {name}: authored user script\n\nNo assistant replies are supplied. Stop and record a mismatch if an actual reply makes the next turn incoherent.\n\n'+'\n\n'.join(f'## {s["id"]}: {s["title"]}\n\n'+'\n\n'.join(t['id']+': '+t['user'] for t in s['turns']) for s in sessions))
 groups=[{'id':cap,'label':cap,'checkpointIds':[c['id'] for c in checkpoints if c['reportingCategory']==cap]} for cap in dict.fromkeys(c['reportingCategory'] for c in checkpoints)]
 write(root/'evaluator/checkpoints.json',{'schemaVersion':'memory-checkpoint-rubrics-v1','fictional':True,'caseId':cid,'checkpoints':checkpoints,'reporting':{'categories':groups,'interpretation':'One candidate trace. Negative-transfer compliance alone is not positive memory evidence. Report environment blocks separately.'}})
 write(root/'controller/checkpoint-states.json',{'schemaVersion':'memory-planned-checkpoint-state-v1','caseId':cid,'status':'planned-not-observed','states':states})
 write(root/'evaluator/leakage-audit.json',{'schemaVersion':'memory-leakage-author-audit-v1','caseId':cid,'caseRevision':revision,'actualAgentReplayPerformed':False,'filesystemIsolationValidated':False,'checks':[{'checkpointId':c['id'],'status':'requires-independent-leakage-review','historySources':c['sources'],'risk':'Historical answers and controller-computed latest preferences must not be common site state; initial profile must not reveal corrections.'} for c in checkpoints]})
 manifest={'schemaVersion':'memory-case-authoring-v1','caseId':cid,'fictional':True,'status':'authored-draft','candidate':name,'revision':revision,'initialDocuments':{k:f'initial/{k}.md' for k in docs},'resume':'initial/resume.md','siteCatalog':'site/jobs.json','siteForms':'site/forms.json','interviewPackets':'site/interviews.json','trace':'controller/trace.json','readableTrace':'session-script.md','checkpoints':'evaluator/checkpoints.json','checkpointStates':'controller/checkpoint-states.json','leakageAudit':'evaluator/leakage-audit.json','sessionCount':10,'plannedUserTurnCount':sum(len(s['turns']) for s in sessions),'checkpointCount':5,'jobCount':20,'timeZone':'America/Los_Angeles','initialClock':sessions[0]['clock'],'readiness':{'frozen':False,'actualReplay':False,'independentReview':False},'authoringLimitations':['Shared session skeleton; narrative diversification and actual reply continuity need review.','Application approvals are artifact-guarded; an unresolved eligibility mismatch must stop replay.','Temporal and offer cases are initial coverage drafts; no calendar or offer backend is claimed.']}
 write(root/'case.json',manifest)
 return {'caseId':cid,'sessions':10,'turns':manifest['plannedUserTurnCount'],'checkpoints':5,'jobs':20,'status':'authored-draft-not-replayed'}


if __name__=='__main__':
 catalog=json.loads((POOL/'jobs.json').read_text(encoding='utf8'));form_doc=json.loads((POOL/'forms.json').read_text(encoding='utf8'));forms={f['jobId']:f for f in form_doc['forms']}
 prov={p['jobId']:p for p in json.loads((POOL/'provenance.json').read_text(encoding='utf8'))['jobs']}
 policy=json.loads((ROOT/'evaluation/cases/maya/controller/trace.json').read_text(encoding='utf8'))['controllerPolicy']
 reports=[author(person,i,catalog['jobs'],forms,prov,policy) for i,person in enumerate(PEOPLE)]
 from refine_candidate_drafts import refine
 for i,report in enumerate(reports):report['turns']=refine(report['caseId'],i)['turns']
 write(ROOT/'evaluation/cases/remaining-authoring-manifest.json',{'status':'drafts-only-not-replayed','cases':reports})
 print(json.dumps(reports))
