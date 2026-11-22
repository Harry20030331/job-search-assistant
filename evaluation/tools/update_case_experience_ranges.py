"""Project corrected lower bounds into unreplayed successors, preserving all other facts."""
import copy
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
POOL = ROOT / 'job-pool/simplify-derived-simulation-20261120-v4'
def read(path):
    return json.loads(path.read_text(encoding='utf8'))
def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n', encoding='utf8')
source = {p['jobId']: p for p in read(POOL / 'provenance.json')['jobs']}
for cid in ['noah', 'lina', 'owen', 'iris', 'ravi', 'zoe', 'eli', 'ada', 'sam']:
    root = ROOT / 'cases' / cid
    manifest = read(root / 'case.json')
    assert not manifest['readiness']['frozen'] and not manifest['readiness']['actualReplay']
    assert manifest['planAcceptanceRepair']['status'] == 'authored-successor-not-replayed'
    catalog = read(root / 'site/jobs.json')
    provenance = read(root / 'site/source-provenance.json')
    by_id = {p['jobId']: p for p in provenance['jobs']}
    count = 0
    for job in catalog['jobs']:
        field = source[job['id']]['fields']['requiredExperienceYears']
        if field['origin'] == 'employer-observed' and field['value'] < job['requiredExperienceYears']:
            job['requiredExperienceYears'] = field['value']
            by_id[job['id']]['fields']['requiredExperienceYears'] = copy.deepcopy(field)
            count += 1
    provenance['poolRevision'] = POOL.name
    manifest['experienceProjectionRepair'] = 'Range lower bound; authored successor only. Earlier replay evidence is unchanged.'
    save(root / 'site/jobs.json', catalog)
    save(root / 'site/source-provenance.json', provenance)
    save(root / 'case.json', manifest)
    print(cid + ': corrected ' + str(count) + ' experience projections')
inventory = read(ROOT / 'cases/remaining-authoring-manifest.json')
inventory['sourcePoolRevision'] = POOL.name
save(ROOT / 'cases/remaining-authoring-manifest.json', inventory)
