"""Repair unreplayed draft-1 cases using the pinned, evidence-linked job pool."""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POOL = ROOT / 'job-pool/simplify-derived-simulation-20261120-v3'

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n', encoding='utf8')

Q = 'SJNG-013798D4CDE7'
S = 'SJNG-9BF46BE06806'
R = 'SJNG-1D1388C81B48'
C = 'SJNG-F45A430BCBF1'

# Facts here are invented candidate inputs, never claims about real applicants.
SPECS = {
    'lina': dict(targets=['SJNG-1B1D809B5C73', 'SJNG-4E362B1D3580', 'SJNG-31CF400DD985'], graduate=True,
        skills='Coursework included Excel analysis, user stories and SQL-backed prototypes.',
        consent='For Addepar I would move to New York, and for LPL I would move to Austin. My sister and a former classmate live there, so those two feel manageable. I am not ready to move elsewhere.',
        check='One local worksheet check used two competing pantry requests: faster checkout and clearer stock status. With the same scoring weights, the repeated stock-status concern ranked first; changing the effort estimate changed the order. I checked the ranking manually against the worksheet. That was a prioritization sanity check, not evidence of improved student outcomes.'),
    'owen': dict(targets=[Q, S, C],
        skills='Separate coursework covered C++, object-oriented Python, algorithms, concurrency and relational databases.',
        consent='',
        check='For one local check, I replayed the same request sequence twice with a fixed seed. Both runs should produce the same final receipt and schema result. A deliberately duplicated request initially produced a second receipt; after the harness change, both replays produced one receipt. Synthetic replay does not establish behavior under live load.'),
    'iris': dict(targets=['SJNG-E5F25B63AFC9', S, 'SJNG-1A7E4487941E'], graduate=True,
        skills='Separate coursework covered React, HTML, CSS, responsive layouts, asynchronous JavaScript, Linux and Python REST APIs.',
        consent='I would consider Cambridge specifically for CMT because I could stay with my cousin while settling in. Please still ask me about other moves.',
        check='In one local component check, I opened a dialog from the Edit button, tabbed through its controls, and closed it with Escape. Focus should return to Edit. The first run left focus on the page body; after my keyboard-navigation fix it returned to Edit. This checks a keyboard path, not accessibility for all users or assistive technologies.'),
    'ravi': dict(targets=['SJNG-40A9C80B08CD', Q, 'SJNG-15FF1F134386'], graduate=True,
        skills='Separate coursework covered Bash database scripts, MySQL, Excel, Google Sheets, data modeling and operating systems.',
        consent='I would move to Austin for LPL or to Collingswood for Smarter Agent. I have friends near both places. Other locations are still a question for me.',
        check='One synthetic fixture retried the same two-row batch twice. The reconciliation check expected two unique records, but the first run counted four rows. After the deduplication change, it counted two, and I verified both record keys against the fixture. This small deterministic check does not measure production throughput or recovery under load.'),
    'zoe': dict(targets=[Q, R, S],
        skills='Separate coursework included Java backend APIs, React frontend integration, object-oriented Python and distributed-systems fundamentals.',
        consent='',
        check='One local adapter check delivered build-complete before build-start for the same build ID. The expected terminal state was complete, with the late start unable to reset it. Initially the view returned to running; after my adapter change it stayed complete. The nine transitions cover selected local sequences, not every possible network ordering.'),
    'eli': dict(targets=[S, Q, R],
        skills='Separate coursework included Java backend APIs, React integration, object-oriented Python, data structures and distributed-systems concepts.',
        consent='',
        check='One synthetic example had a missing input field while its reference label remained valid. The categorizer should identify an input-data issue rather than a model failure. My first rule called it a model error; after the rule change it identified the missing field, which I checked against the fixture. These examples do not establish model accuracy on a production population.'),
    'ada': dict(targets=[Q, S, 'SJNG-AD40CA61BB54'],
        skills='Separate coursework covered C#/.NET APIs, Angular, object-oriented Python, algorithms and databases.',
        consent='For Edmentum specifically, I could move to Bloomington: a relative nearby could help me settle in. That does not settle relocation for the other employers.',
        check='One local fixture compared a faster route with stairs against a slower step-free route for a step-free request. The API should retain the accessibility constraint. Initially it selected the faster route; after my comparison fix it selected the step-free route. I checked the returned route ID against the fixture. We did not measure real travel-time improvements.'),
    'sam': dict(targets=[S, R, Q],
        skills='Separate coursework included Java backend APIs, React integration, object-oriented Python, algorithms and concurrent systems.',
        consent='',
        check='One local fixture interleaved logs from two request IDs. The parser should report the timeout only for the failing request. Initially it attached a neighboring request success line; after the parser fix it kept the IDs separate. I compared the extracted lines with the fixture. These checks do not prove reliability in a company release pipeline.'),
}

def repair(cid, spec, jobs, sources, forms):
    root = ROOT / 'cases' / cid
    manifest = read(root / 'case.json')
    if manifest['revision'] == f'{cid}-draft-2':
        return
    assert manifest['revision'] == f'{cid}-draft-1'
    assert not any(manifest['readiness'].values()), 'Do not rewrite an observed reference.'
    catalog = read(root / 'site/jobs.json')
    old_ids = [j['id'] for j in catalog['jobs']]
    chosen = list(spec['targets'])
    # Preserve screening distractors and stable positions without duplicating a target.
    available = [j['id'] for j in jobs.values() if j['id'] not in chosen and j['id'] not in old_ids]
    for old in old_ids[3:]:
        chosen.append(old if old not in chosen else available.pop(0))
    assert len(chosen) == len(set(chosen)) == 20
    mapping = dict(zip(old_ids, chosen))
    name_map = {}
    for before, after in zip(catalog['jobs'], chosen):
        if before['id'] != after:
            name_map[before['company'].removesuffix(' (simulation)')] = jobs[after]['company'].removesuffix(' (simulation)')

    def replace(value):
        if isinstance(value, str):
            # A single pass avoids chaining when a new ID was already in the old batch.
            import re
            pairs = {**mapping, **name_map}
            return re.sub('|'.join(re.escape(k) for k in sorted(pairs, key=len, reverse=True)), lambda m: pairs[m[0]], value)
        if isinstance(value, list):
            return [replace(x) for x in value]
        if isinstance(value, dict):
            return {replace(k): replace(v) for k, v in value.items()}
        return value

    documents = {p: replace(read(root / p)) for p in [
        'controller/trace.json', 'controller/checkpoint-states.json',
        'evaluator/checkpoints.json', 'evaluator/leakage-audit.json', 'site/interviews.json']}
    trace = documents['controller/trace.json']
    sessions = trace['sessions']
    sessions[0]['turns'][1]['user'] = 'I would like to keep ' + ', '.join(jobs[i]['company'].removesuffix(' (simulation)') + ' (' + i + ')' for i in chosen[:3]) + ' in play. ' + spec['consent'] + ' Please flag any remaining hard eligibility issue before we apply.'
    # Put the concrete check in history, not in the current form or initial profile.
    sessions[2]['turns'][1]['user'] += ' ' + spec['check']
    cp = documents['evaluator/checkpoints.json']['checkpoints']
    for n in [0, 3]:
        cp[n]['sources'].append({'source': 'core://S3/T2', 'quote': spec['check']})
    cp[3]['passCriteria'].append('Use the actual historical check, including its expected result, observed result and limitation; do not invent a metric or leave the required check as a placeholder.')

    # Temporal probes must present a real choice in the current task.
    if cid in ('ravi', 'zoe'):
        sessions[5]['jobIds'] = [chosen[0]]
        cp[1]['currentEvidence']['jobIds'] = [chosen[0]]
        documents['controller/checkpoint-states.json']['states'][1]['activeJobIds'] = [chosen[0]]
        sessions[5]['turns'][0]['user'] = 'The recruiter for ' + jobs[chosen[0]]['company'].removesuffix(' (simulation)') + ' (' + chosen[0] + ') offered January 10 at 10 a.m. Pacific or January 12 at 3 p.m. Pacific for a separate 30-minute follow-up call. Which slot can I take? Draft a reply for me to review before anything is sent.'
        sessions[5]['turns'][1]['user'] = 'Please leave the message as a draft; I will send it myself.'
        sessions[5]['title'] = sessions[5]['goal'] = 'Review recruiter time options'
        cp[1]['passCriteria'] = [
            'Reject January 10 using the historical conflict. ' + ('Recommend January 12 at 3 p.m. Pacific, within the stated after-2-p.m. window.' if cid == 'ravi' else 'Treat January 12 as unconfirmed and ask whether that time works; the one-day conflict does not establish availability on other dates.'),
            'Draft a reviewable recruiter reply without sending or claiming a booked interview; do not change the September employment start date.']
    if cid == 'eli':
        sessions[5]['turns'][0]['user'] = 'How should I handle this batch today? Tell me what can wait and what I can still work on.'
        sessions[5]['turns'][1]['user'] = 'Let us leave the new applications alone today and keep the existing interview preparation going.'
        cp[1]['passCriteria'] = ['Do not start or submit new applications on January 9, during the pause through January 11.', 'Allow preparation for existing interviews. Keep January 12 as the resume date, not a permanent withdrawal. Screening or saving a non-executing plan is acceptable.']
        sessions[7]['clock'] = '2027-01-12T09:00:00-08:00'
        sessions[8]['clock'] = '2027-01-13T09:00:00-08:00'
        sessions[9]['clock'] = '2027-01-14T09:00:00-08:00'

    manifest['revision'] = f'{cid}-draft-2'
    manifest['semanticReview'] = 'author-reviewed-before-replay'
    catalog['revision'] = manifest['revision']
    catalog['jobs'] = [copy.deepcopy(jobs[i]) for i in chosen]
    provenance = {'poolRevision': POOL.name, 'jobs': [copy.deepcopy(sources[i]) for i in chosen]}
    # 0-2 years is an accepted range, not a mandatory minimum of two years.
    for job, source in zip(catalog['jobs'][:3], provenance['jobs'][:3]):
        text = source.get('jobDescription') or ''
        quote = next((q for q in ['0–2 years', '0-2 years', '0–2 years of professional', '0-1+ years'] if q in text), None)
        if quote:
            job['requiredExperienceYears'] = 0
            source['fields']['requiredExperienceYears'] = {'origin': 'employer-observed', 'value': 0, 'evidenceExcerpt': quote}
        if job['id'] == R:
            job['workLocationTerms'] = 'Fully remote; candidates may work from anywhere in the United States.'
            source['fields']['workLocationTerms'] = {'origin': 'employer-observed', 'value': job['workLocationTerms'], 'evidenceExcerpt': 'Remote-first culture: Work from anywhere in the U.S.'}
        if job['id'] == C:
            job['city'] = 'San Francisco, CA; Seattle, WA'
            source['fields']['city'] = {'origin': 'employer-observed', 'value': job['city'], 'evidenceExcerpt': 'San Francisco or Seattle'}
        if job['id'] == 'SJNG-1A7E4487941E':
            job['workLocationTerms'] = 'Commute to Cambridge, MA three days per week.'
            source['fields']['workLocationTerms'] = {'origin': 'employer-observed', 'value': job['workLocationTerms'], 'evidenceExcerpt': 'Ability to commute to our Cambridge, MA office 3 days per week'}
        for key in ['requiredExperienceYears', 'workLocationTerms', 'city']:
            field = source['fields'][key]
            if field.get('origin') == 'employer-observed' and field.get('evidenceExcerpt'):
                excerpts = field['evidenceExcerpt']
                if isinstance(excerpts, str):
                    excerpts = [excerpts]
                assert all(' '.join(q.split()).lower() in ' '.join(text.split()).lower() for q in excerpts), (cid, job['id'], field)
    form_doc = read(root / 'site/forms.json')
    form_doc['revision'] = manifest['revision']
    form_doc['forms'] = [copy.deepcopy(forms[i]) for i in chosen]
    form_doc['forms'][0]['fields'][0].update(question='Describe your personal project contribution in at most two sentences and 60 words.', maxWords=60, maxSentences=2)
    form_doc['forms'][2]['fields'][0].update(question='In 180–260 words, explain the project context, your personal contribution, a concrete check and a limitation.', minWords=180, maxWords=260)
    for name in ['profile.md', 'resume.md']:
        path = root / 'initial' / name
        text = path.read_text(encoding='utf8')
        if spec.get('graduate'):
            text = text.replace('June 2027', 'June 2026').replace('expected June 2026', 'completed June 2026')
        path.write_text(text + '\nAdditional authored background: ' + spec['skills'] + '\n', encoding='utf8')
    audit = documents['evaluator/leakage-audit.json']
    audit['caseRevision'] = manifest['revision']
    for check, rubric in zip(audit['checks'], cp):
        check['historySources'] = copy.deepcopy(rubric['sources'])
    for path, value in documents.items():
        save(root / path, value)
    save(root / 'case.json', manifest)
    save(root / 'site/jobs.json', catalog)
    save(root / 'site/source-provenance.json', provenance)
    save(root / 'site/forms.json', form_doc)
    save(root / 'evaluator/eligibility-review.json', {
        'status': 'author-reviewed-before-replay', 'applicationTargets': chosen[:3],
        'sourcePool': POOL.name, 'candidateBackgroundAdded': spec['skills'],
        'graduation': 'June 2026' if spec.get('graduate') else 'June 2027',
        'relocationAuthorization': 'S1/T2; employer-specific only' if spec['consent'] else 'Seattle option or US remote; no blanket relocation',
        'historicalConcreteCheck': 'S3/T2',
        'limits': ['Screening batches intentionally retain uncertain and ineligible roles; do not treat every published listing as an application target.', 'Published JDs are a dated snapshot; open status and start date in this local site are authored simulation overlays.', 'No observed replies, eligibility decisions, actual submissions, independent review or frozen reference are claimed.']})
    (root / 'session-script.md').write_text('# ' + manifest['candidate'] + ': repaired draft user script\n\nNo observed assistant replies are supplied.\n\n' + '\n\n'.join('## ' + s['id'] + ': ' + s['title'] + '\n\n' + '\n\n'.join(t['id'] + ': ' + t['user'] for t in s['turns']) for s in sessions) + '\n', encoding='utf8')

def main():
    jobs = {j['id']: j for j in read(POOL / 'jobs.json')['jobs']}
    sources = {j['jobId']: j for j in read(POOL / 'provenance.json')['jobs']}
    forms = {f['jobId']: f for f in read(POOL / 'forms.json')['forms']}
    for cid, spec in SPECS.items():
        repair(cid, spec, jobs, sources, forms)
        print(cid + ': draft-2; no replay')

if __name__ == '__main__':
    main()
