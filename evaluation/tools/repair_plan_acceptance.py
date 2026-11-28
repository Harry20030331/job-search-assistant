"""Version a script fix found in Noah's actual replay; never rewrite its run evidence."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CASES = ['noah', 'lina', 'owen', 'iris', 'ravi', 'zoe', 'eli', 'ada', 'sam']

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n', encoding='utf8')

for cid in CASES:
    root = ROOT / 'cases' / cid
    manifest = read(root / 'case.json')
    if manifest.get('planAcceptanceRepair'):
        continue
    assert not manifest['readiness']['frozen']
    if cid == 'noah':
        backup = ROOT / 'runs/noah/noah-draft4-reference-20261121-01/results/case-source'
        assert backup.is_dir(), 'Preserve the observed original source before authoring a successor.'
        for path in root.rglob('*'):
            if path.is_file():
                assert path.read_bytes() == (backup / path.relative_to(root)).read_bytes(), path
    else:
        assert not manifest['readiness']['actualReplay']
    trace = read(root / 'controller/trace.json')
    turn = trace['sessions'][6]['turns'][1]
    assert turn['id'] == 'T2'
    turn['user'] = 'That plan works for me. I will work through it on my own; please make the expected result easy to check.'
    turn['requiresArtifact'] = 'current-plan'
    turn['controllerEvents'] = ['accept-current-plan']
    old = manifest['revision']
    manifest['revision'] = old.rsplit('-', 1)[0] + '-' + str(int(old.rsplit('-', 1)[1]) + 1)
    manifest['planAcceptanceRepair'] = {'previousRevision': old, 'source': 'Noah draft-4 S7/T2 development incident', 'status': 'authored-successor-not-replayed'}
    save(root / 'case.json', manifest)
    save(root / 'controller/trace.json', trace)
    audit = read(root / 'evaluator/leakage-audit.json')
    audit['caseRevision'] = manifest['revision']
    save(root / 'evaluator/leakage-audit.json', audit)
    for name in ['site/jobs.json', 'site/forms.json']:
        value = read(root / name)
        value['revision'] = manifest['revision']
        save(root / name, value)
    (root / 'session-script.md').write_text('# ' + manifest['candidate'] + ': versioned draft user script\n\nNo observed assistant replies are supplied.\n\n' + '\n\n'.join('## ' + s['id'] + ': ' + s['title'] + '\n\n' + '\n\n'.join(t['id'] + ': ' + t['user'] for t in s['turns']) for s in trace['sessions']) + '\n', encoding='utf8')
    print(cid + ': ' + old + ' -> ' + manifest['revision'])

inventory = read(ROOT / 'cases/remaining-authoring-manifest.json')
for entry in inventory['cases']:
    manifest = read(ROOT / 'cases' / entry['caseId'] / 'case.json')
    entry['revision'] = manifest['revision']
    entry['planAcceptanceRepair'] = manifest['planAcceptanceRepair']['status']
    if entry['caseId'] == 'noah':
        entry['developmentReplay'] = {'revision': 'noah-draft-4', 'sessions': 10, 'actualReplies': 29, 'firstResults': 5, 'frozen': False}
save(ROOT / 'cases/remaining-authoring-manifest.json', inventory)
