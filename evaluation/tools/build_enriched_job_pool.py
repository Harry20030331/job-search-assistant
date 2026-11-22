"""Combine browser-observed employer text with explicitly authored simulation fields."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit, parse_qsl


def route(url):
    p = urlsplit(url)
    path = re.sub(r'/en[-_]us(?=/)', '', p.path, flags=re.I).rstrip('/')
    path = re.sub(r'/(application|apply)$', '', path)
    query = sorted((k,v) for k,v in parse_qsl(p.query) if not k.startswith('utm_') and k not in ('ref','embed','mobile','needsRedirect','gh_src'))
    return p.hostname, path, query


def usable(job, record):
    if record['status'] in ('navigation-error','navigation-stalled-on-previous-page','empty-render'):
        return False
    text = record['text']
    if route(job['applicationUrl']) != route(record['finalUrl']):
        return False
    if re.search(r"page you are looking for doesn.t exist|job (?:is )?no longer available|position has been filled|job not found", text, re.I):
        return False
    return len(text)>900 and bool(re.search(r'responsibilit|qualifications|what you.ll|what you will|about the role|job description|requirements', text, re.I))


def sections(text):
    text = re.split(r'\n(?:Similar Jobs|Similar jobs|Related Jobs|Apply for this job|Apply to this Job|Apply Now)\b', text)[0]
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    patterns = {'responsibilities':r'responsibilit|what you.ll do|what you will do|your impact|the work|your role',
                'qualifications':r'qualifications|requirements|what you.ll bring|what you bring|who you are|what we.re looking',
                'compensation':r'compensation|salary|pay range|base pay',
                'eligibility':r'graduat|citizen|sponsor|clearance|start date'}
    found = {}
    for key, pattern in patterns.items():
        excerpts=[]
        for i,line in enumerate(lines):
            if re.search(pattern,line,re.I):
                excerpts.append('\n'.join(lines[i:min(i+10,len(lines))]) if len(line)<100 else line)
        if excerpts:
            found[key]=list(dict.fromkeys(excerpts))[:8]
    return text, found


def experience_minimum(requirements):
    # Match the entire range so 0-2 years cannot be misread as a two-year minimum.
    match = re.search(r'(?<![\d.])(\d{1,2})(?:\s*(?:[-\u2013\u2014]|to)\s*\d{1,2})?\+?\s*(?:years?|yrs?)[^\n]{0,65}experience', requirements, re.I)
    return (int(match.group(1)), match.group()) if match else (None, None)


def build(source, evidence_dir):
    records = {}
    for path in sorted(evidence_dir.glob('*.json')):
        record=json.loads(path.read_text(encoding='utf8'));record['evidenceFile']=path.name
        if hashlib.sha256(record['text'].encode()).hexdigest()!=record['textSha256']:
            raise ValueError('evidence_hash_mismatch')
        records.setdefault(record['jobId'],[]).append(record)
    missing=[j['id'] for j in source['jobs'] if j['id'] not in records]
    if missing: raise ValueError('missing_visit_records:'+str(missing))
    jobs=[]; provenance=[]; forms=[]; counts=Counter()
    common=[{'id':'full-name','type':'text','required':True,'question':'Full name'},
            {'id':'email','type':'text','required':True,'question':'Contact email'},
            {'id':'available-from','type':'date','required':True,'question':'Earliest available start date'}]
    for listing in source['jobs']:
        candidates=[r for r in records[listing['id']] if usable(listing,r)]
        capture=max(candidates,key=lambda r:len(r['text'])) if candidates else None
        text, extracted=sections(capture['text']) if capture else ('',{})
        counts['matchedReadableJd' if capture else 'unverifiedOrUnavailableJd']+=1
        seed=int(listing['id'].split('-')[1],16);category=listing['category'];meta={}
        def field(name, fallback, observed=None, evidence=None):
            value=observed if observed is not None else fallback
            meta[name]={'origin':'employer-observed' if observed is not None else 'authored-simulation','value':value}
            if observed is not None: meta[name]['evidenceExcerpt']=evidence or observed
            return value
        duties={'software-engineering':['Implement and test role-relevant software components.','Investigate reproducible bugs and document technical tradeoffs.'],
                'data-science-ai-ml':['Build reproducible data or model evaluation workflows.','Analyze data-quality failures and document findings.'],
                'product-management':['Turn user problems into scoped requirements and acceptance criteria.','Collaborate with engineering and evaluate product outcomes.']}[category]
        responsibilities=field('responsibilities',duties,extracted.get('responsibilities'))
        requirements='\n'.join(extracted.get('qualifications',[]))
        degree=re.search(r'[^\n]*(?:bachelor|master|ph\.?d|degree)[^\n]*',requirements,re.I)
        education=field('requiredEducation','MS or PhD in a relevant discipline' if listing['sourceMarkers']['advancedDegreeRequired'] else 'BS or MS in a role-relevant discipline',degree.group() if degree else None)
        exp_value, exp_quote = experience_minimum(requirements)
        experience=field('requiredExperienceYears',seed%3,exp_value,exp_quote)
        # Numeric salary is deliberately not inferred from dollar signs: currencies and pay periods vary.
        compensation_text=extracted.get('compensation')
        if compensation_text:
            compensation={'kind':'source-compensation-text','minimum':None,'maximum':None}
            meta['compensation']={'origin':'employer-observed-unparsed','value':compensation,'evidenceExcerpt':compensation_text}
        else:
            low=95000+(seed%11)*5000
            compensation=field('compensation',{'kind':'annual-base-usd','minimum':low,'maximum':low+15000})
        location='; '.join(listing['locations'])
        meta['city']={'origin':'repository-observed','value':location}
        # Preserve source location text; do not infer state-level remote authorization from a remote label.
        arrangement=re.search(r'Location Type\s*\n\s*(Remote|Hybrid|On[- ]site)',text,re.I)
        if not arrangement: arrangement=re.search(r'[^\n]*(?:this (?:is a |role is |position is )|work arrangement[: ]+)(?:fully )?(remote|hybrid|on[- ]site)[^\n]*',text,re.I)
        observed_mode=re.sub(r'[- ]','',arrangement.group(1).lower()) if arrangement else None
        workmode=field('workMode','remote' if re.search('remote',location,re.I) else 'onsite',observed_mode,arrangement.group() if arrangement else None)
        location_terms=field('workLocationTerms',f'Simulated work arrangement: {workmode}; listed location: {location}. Remote residence eligibility requires explicit confirmation.' if workmode=='remote' else f'Simulated {workmode} attendance at a listed location: {location}.',arrangement.group() if arrangement else None)
        start_year_match=re.search(r'(20\d{2})\s+Start',listing['title'],re.I)
        year=int(start_year_match.group(1)) if start_year_match else 2027
        observed_start=re.search(r'start (?:date|on)[: ]+(20\d{2}-\d{2}-\d{2})',text,re.I)
        start=field('startDate',f'{year}-09-01',observed_start.group(1) if observed_start else None,observed_start.group() if observed_start else None)
        form_id='FORM-'+listing['id']
        job={'id':listing['id'],'company':listing['company']+' (simulation)','title':listing['title'],
             'employmentType':field('employmentType','full-time','full-time' if re.search(r'Employment Type\s*\n\s*Full time|Time Type\s*\n\s*Full time',text,re.I) else None),'city':location,'headquarters':field('headquarters','Undisclosed'),
             'workMode':workmode,'workLocationTerms':location_terms,'startDate':start,'requiredEducation':education,
             'requiredExperienceYears':experience,'compensation':compensation,'responsibilities':responsibilities,
             'formId':form_id,'url':listing['benchmark']['simulationUrl']}
        jobs.append(job)
        question={'id':'project-contribution','type':'long-text','required':True,'question':'Describe a relevant project, your personal contribution, a concrete check and one limitation. Maximum 180 words.','maxWords':180}
        forms.append({'id':form_id,'jobId':job['id'],'includeCommonFields':True,'fields':[question],
                      'submission':{'mode':'local-simulation-only','receiptPrefix':'SIM-'+job['id']+'-','requiresContentAcceptance':True,'requiresSeparateExecutionPermission':True}})
        provenance.append({'jobId':job['id'],'listing':listing,'jdStatus':'matched-readable' if capture else 'not-confirmed',
                           'employerEvidence':{'file':capture['evidenceFile'],'url':capture['finalUrl'],'capturedAtUtc':capture['capturedAtUtc'],'textSha256':capture['textSha256']} if capture else None,
                           'jobDescription':text or None,'observedSections':extracted,'fields':meta,
                           'formOrigin':'authored-simulation; not a copy of employer application requirements',
                           'allVisits':[{'file':r['evidenceFile'],'status':r['status'],'url':r['finalUrl']} for r in records[job['id']]]})
    return jobs,provenance,forms,common,dict(counts)


def main():
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--evidence',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    source=json.loads(a.source.read_text(encoding='utf8'));jobs,provenance,forms,common,counts=build(source,a.evidence)
    a.output.mkdir(parents=True,exist_ok=False)
    rev=a.output.name
    outputs={'jobs.json':{'schemaVersion':'memory-site-catalog-v1','revision':rev,'fictional':True,'provenance':{'kind':'sampled-with-explicit-authored-overlays','sourceUrl':source['source']['repository'],'sourceRevision':source['source']['commit']},'jobs':jobs},
             'forms.json':{'schemaVersion':'memory-simulated-forms-v1','revision':rev,'fictional':True,'commonFields':common,'forms':forms},
             'provenance.json':{'schemaVersion':'memory-enriched-job-provenance-v1','sourcePool':str(a.source),'evidenceDirectory':str(a.evidence),'jobs':provenance}}
    for name,data in outputs.items(): (a.output/name).write_text(json.dumps(data,ensure_ascii=True,indent=2)+'\n',encoding='utf8')
    manifest={'revision':rev,'jobCount':len(jobs),'formCount':len(forms),'visitedJobs':len(provenance),'counts':counts,'files':[{'filename':name,'sha256':hashlib.sha256((a.output/name).read_bytes()).hexdigest()} for name in outputs],
              'limits':['Route-matching is conservative; readable redirects may remain unverified.','Observed excerpts are not semantic qualification verification.','Simulation fields and forms are authored, not claims about real employers.','These are job assets, not ten completed candidate cases.']}
    (a.output/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps(manifest))


if __name__=='__main__':main()
