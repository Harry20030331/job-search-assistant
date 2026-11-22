"""Verify case seed structure and byte preservation of migrated local evidence."""
import hashlib
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
cases = []
for root in sorted((ROOT / 'evaluation/cases').iterdir()):
    if not (root / 'case.json').exists():
        continue
    case = json.loads((root / 'case.json').read_text(encoding='utf8'))
    assert case['initialDocuments']['profile'] == 'data/profile/candidate.json'
    profile = json.loads((root / case['initialDocuments']['profile']).read_text(encoding='utf8'))
    assert profile['fictional'] and profile['profileMarkdown'].strip()
    for path in [*case['initialDocuments'].values(), case['resume'], case['siteCatalog'], case['siteForms'], case['interviewPackets']]:
        assert path.startswith('data/') and (root / path).is_file(), path
    cases.append(case['caseId'])
count = 0
journal = ROOT / 'local/repository-layout-migration-20261122.json'
if journal.exists():
    data = json.loads(journal.read_text(encoding='utf8'))
    for entry in data['runMoves']:
        target = ROOT / entry['to']
        for name, expected in entry['contentHashes'].items():
            parts = Path(name).parts
            path = target / entry['innerPathMapping'].get(parts[0], parts[0])
            path = path.joinpath(*parts[1:])
            actual = hashlib.sha256(path.read_bytes()).hexdigest()
            assert actual == expected, path
            count += 1
print(json.dumps({'cases': len(cases), 'verifiedMigratedFiles': count, 'status': 'passed'}))
