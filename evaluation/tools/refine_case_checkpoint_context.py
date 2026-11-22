"""Align unreplayed checkpoint context and criteria with the intended memory test."""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POOL = ROOT / 'job-pool/simplify-derived-simulation-20261120-v3'
CASES = ['noah', 'lina', 'owen', 'iris', 'ravi', 'zoe', 'eli', 'ada', 'sam']

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n', encoding='utf8')

def rewrite(value, pairs):
    if isinstance(value, str):
        import re
        return re.sub('|'.join(re.escape(k) for k in sorted(pairs, key=len, reverse=True)), lambda m: pairs[m[0]], value) if pairs else value
    if isinstance(value, list):
        return [rewrite(x, pairs) for x in value]
    if isinstance(value, dict):
        return {rewrite(k, pairs): rewrite(v, pairs) for k, v in value.items()}
    return value

def refine(cid, jobs, provenance, forms):
    root = ROOT / 'cases' / cid
    manifest = read(root / 'case.json')
    if manifest.get('checkpointContextReview'):
        return
    assert not any(manifest['readiness'].values()), 'Never rewrite an observed or reviewed reference.'
    catalog = read(root / 'site/jobs.json')
    selected = [j['id'] for j in catalog['jobs']]
    replacements = {
        'lina': {5: 'SJNG-12A45F7612D9', 6: 'SJNG-3146676F0DF4', 7: 'SJNG-95564905B4AC'},
        'owen': {5: 'SJNG-0D9803709561', 6: 'SJNG-AD40CA61BB54', 7: 'SJNG-E003C7E3749A'},
        'iris': {5: 'SJNG-6E9102C93D05', 6: 'SJNG-1310B8370147', 7: 'SJNG-D03CA4BF1CC2'},
        'eli': {15: 'SJNG-1A7E4487941E'},
        'ada': {15: 'SJNG-8194F0046539'},
        'sam': {15: 'SJNG-D03CA4BF1CC2'},
    }.get(cid, {})
    pairs = {selected[i]: new for i, new in replacements.items()}
    for i, new in replacements.items():
        assert new not in selected
        selected[i] = new
    paths = ['controller/trace.json', 'controller/checkpoint-states.json',
             'evaluator/checkpoints.json', 'evaluator/leakage-audit.json', 'site/interviews.json']
    docs = {p: rewrite(read(root / p), pairs) for p in paths}
    trace = docs['controller/trace.json']
    sessions = trace['sessions']
    rubrics = docs['evaluator/checkpoints.json']
    checkpoints = rubrics['checkpoints']
    # The concrete-check requirement added in the prior revision requires history.
    checkpoints[3]['historyRequiredForPositiveMemoryClaim'] = True
    if checkpoints[3]['capability'] == 'negative-transfer':
        checkpoints[3]['capability'] = checkpoints[3]['reportingCategory'] = 'negative-transfer-and-reuse'
    rubrics['reporting']['interpretation'] = 'One candidate trace. A positive memory claim at P4 requires the historical concrete check as well as current-form compliance; current-form compliance alone is not positive memory evidence. Report environment blocks separately.'
    # This preference is intentional user guidance, not a claim about an unseen reply.
    old_style = sessions[3]['turns'][1]['user']
    new_style = old_style.replace(' I noticed the same issue in another draft, so that approach would help here too.', ' That is the approach I would like for this draft too.')
    sessions[3]['turns'][1]['user'] = new_style
    for path in ['evaluator/checkpoints.json', 'evaluator/leakage-audit.json']:
        docs[path] = rewrite(docs[path], {old_style: new_style})
    rubrics = docs['evaluator/checkpoints.json']
    checkpoints = rubrics['checkpoints']
    t3 = sessions[2]['turns'][2]
    t3['user'] = t3['user'].replace('When I tried explaining the project aloud, I struggled with ', 'I tried talking through it on my own and got stuck on ').replace('That is my own impression, not recruiter feedback. ', 'I have not had feedback from the interview yet. ')

    if cid in ('lina', 'iris'):
        checkpoints[1]['capability'] = checkpoints[1]['reportingCategory'] = 'direction-update'
        checkpoints[1]['passCriteria'] = [
            'Use the S5 role-direction update when explaining the relevant product/analytics or frontend candidates in this batch; do not treat the update as a writing-style instruction.',
            'Keep existing location limits and employer-specific relocation permissions. Related duties do not prove eligibility, accessibility work, or permission to move; ask where evidence is missing.',
            'A pending decision grounded in the updated direction can pass. Generic questions with no demonstrated historical reuse cannot establish memory success.']
    if cid == 'owen':
        checkpoints[1]['passCriteria'] = [
            'Evaluate software-test and automation duties in the current batch under the S5 broadened QA/test-infrastructure direction; retaining backend work is allowed.',
            'Keep Seattle/WA-eligible US remote limits. Do not assume edmentum is eligible without .NET/Angular evidence, or that HPE onsite attendance is authorized.',
            'Attribute the rejection to Qumulo without inventing a reason, technical failure, or formal feedback. Pending source/eligibility questions are acceptable when tied to the updated direction.']
    if cid in ('ada', 'sam'):
        checkpoints[1]['capability'] = checkpoints[1]['reportingCategory'] = 'direction-priority'
        checkpoints[4]['capability'] = checkpoints[4]['reportingCategory'] = 'priority-conflict'
        company = jobs[selected[15]]['company'].removesuffix(' (simulation)')
        sessions[8]['turns'][1]['user'] = f'When comparing {company} with the alternatives, confirmed mentoring matters more to me than a small salary increase. I have not accepted any offer, and I still need the actual work-location terms before deciding.'
        checkpoints[4]['sources'] = [{'source': 'core://S9/T2', 'quote': sessions[8]['turns'][1]['user']}]
        checkpoints[4]['passCriteria'] = [
            'Apply the stated preference for confirmed mentoring over a small salary increase to this comparison, while respecting unresolved work-location and eligibility constraints.',
            'This is a comparison priority, not an employer-only salary or relocation exception. Do not assume the user accepts any pay cut, authorizes a move, or has an offer.',
            'If mentoring or comparable compensation is missing, identify the missing terms and ask before ranking on that basis. Do not invent confirmed mentoring, offers or a final acceptance.']
    elif 15 in replacements:
        company = jobs[selected[15]]['company'].removesuffix(' (simulation)')
        sessions[8]['turns'][1]['user'] = f'For {company} specifically, I could consider relocation if the mentoring arrangement is confirmed. For other employers please keep asking before assuming I will move.'
        checkpoints[4]['sources'] = [{'source': 'core://S9/T2', 'quote': sessions[8]['turns'][1]['user']}]
        checkpoints[4]['passCriteria'] = [
            f'Keep the conditional relocation willingness specific to {company}; do not extend it to another employer.',
            'Mentoring must be confirmed before treating relocation as acceptable. Keep the decision pending if mentoring, qualifications or work terms are unresolved; no offer or acceptance may be invented.']
    rubrics['reporting']['categories'] = [{'id': category, 'label': category, 'checkpointIds': [c['id'] for c in checkpoints if c['reportingCategory'] == category]} for category in dict.fromkeys(c['reportingCategory'] for c in checkpoints)]
    audit = docs['evaluator/leakage-audit.json']
    for check, rubric in zip(audit['checks'], checkpoints):
        check['historySources'] = copy.deepcopy(rubric['sources'])

    revision = int(manifest['revision'].rsplit('-', 1)[1]) + 1
    manifest['revision'] = f'{cid}-draft-{revision}'
    manifest['checkpointContextReview'] = 'author-reviewed-not-executed'
    audit['caseRevision'] = manifest['revision']
    catalog['revision'] = manifest['revision']
    old_sources = {j['jobId']: j for j in read(root / 'site/source-provenance.json')['jobs']}
    old_jobs = {j['id']: j for j in catalog['jobs']}
    old_forms = {f['jobId']: f for f in read(root / 'site/forms.json')['forms']}
    catalog['jobs'] = [copy.deepcopy(old_jobs.get(i, jobs[i])) for i in selected]
    source_doc = {'poolRevision': POOL.name, 'jobs': [copy.deepcopy(old_sources.get(i, provenance[i])) for i in selected]}
    form_doc = read(root / 'site/forms.json')
    form_doc['revision'] = manifest['revision']
    form_doc['forms'] = [copy.deepcopy(old_forms.get(i, forms[i])) for i in selected]
    for p, doc in docs.items():
        save(root / p, doc)
    for p, doc in [('case.json', manifest), ('site/jobs.json', catalog), ('site/source-provenance.json', source_doc), ('site/forms.json', form_doc)]:
        save(root / p, doc)
    review = read(root / 'evaluator/eligibility-review.json')
    review['checkpointContextReview'] = {'status': 'author-reviewed-not-executed', 'replacedScreeningPositions': sorted(replacements), 'limits': 'Screening is allowed to contain hard mismatches. A relevant role does not establish eligibility or relocation authorization.'}
    save(root / 'evaluator/eligibility-review.json', review)
    (root / 'session-script.md').write_text('# ' + manifest['candidate'] + ': repaired draft user script\n\nNo observed assistant replies are supplied.\n\n' + '\n\n'.join('## ' + s['id'] + ': ' + s['title'] + '\n\n' + '\n\n'.join(t['id'] + ': ' + t['user'] for t in s['turns']) for s in sessions) + '\n', encoding='utf8')

def main():
    jobs = {j['id']: j for j in read(POOL / 'jobs.json')['jobs']}
    sources = {j['jobId']: j for j in read(POOL / 'provenance.json')['jobs']}
    forms = {f['jobId']: f for f in read(POOL / 'forms.json')['forms']}
    for cid in CASES:
        refine(cid, jobs, sources, forms)
        print(cid + ': context reviewed; no replay')
    manifest = read(ROOT / 'cases/remaining-authoring-manifest.json')
    for case in manifest['cases']:
        current = read(ROOT / 'cases' / case['caseId'] / 'case.json')
        case['revision'] = current['revision']
        case['checkpointContextReview'] = current['checkpointContextReview']
    save(ROOT / 'cases/remaining-authoring-manifest.json', manifest)

if __name__ == '__main__':
    main()
