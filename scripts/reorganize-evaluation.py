"""One-time layout migration. All moves are bounded to this checkout and never overwrite."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CASES = ROOT / 'evaluation/cases'
RUNS = ROOT / 'evaluation/runs'
JOURNAL = ROOT / 'local/repository-layout-migration-20261122.json'

def read(path):
    return json.loads(path.read_text(encoding='utf8'))

def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=True, indent=2) + '\n', encoding='utf8')

def checked(path):
    value = path.resolve()
    if not value.is_relative_to(ROOT) or value == ROOT:
        raise ValueError('path_outside_checkout:' + str(path))
    return value

def digest_tree(root):
    return {str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(root.rglob('*')) if p.is_file()}

def move(source, target):
    source, target = checked(source), checked(target)
    if not source.exists():
        return
    if target.exists():
        raise ValueError('destination_already_exists:' + str(target))
    target.parent.mkdir(parents=True, exist_ok=True)
    source.rename(target)

def rewrite(value, mapping):
    if isinstance(value, str):
        return mapping.get(value, value)
    if isinstance(value, list):
        return [rewrite(v, mapping) for v in value]
    if isinstance(value, dict):
        return {k: rewrite(v, mapping) for k, v in value.items()}
    return value

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    flat = [p for p in RUNS.iterdir() if p.is_dir() and p.name.startswith(('maya-', 'noah-', 'judge-'))]
    plan = [(p, RUNS / ('maya' if p.name.startswith('maya-') else 'noah' if p.name.startswith('noah-') else '_judge') / p.name) for p in flat]
    extra = ROOT / 'runs/team-handoff-verification'
    if extra.exists():
        plan.append((extra, RUNS / '_infrastructure/team-handoff-verification'))
    if (RUNS / 'pilot-temp').exists():
        plan.append((RUNS / 'pilot-temp', RUNS / '_infrastructure/pilot-temp'))
    print(json.dumps({'caseSeeds': 10, 'runDirectories': len(plan), 'apply': args.apply}))
    if not args.apply:
        return
    journal = read(JOURNAL) if JOURNAL.exists() else {'version': 1, 'runMoves': [], 'caseSeeds': [], 'claim': 'Layout only; no replay or regrading.'}
    # Preserve the exact original Maya source before changing any manifest paths.
    old_maya = RUNS / 'maya-draft3-reference-20261114-01'
    if old_maya.exists() and not (old_maya / 'case-source').exists():
        shutil.copytree(CASES / 'maya', checked(old_maya / 'case-source'))
    for root in sorted(CASES.iterdir()):
        manifest_path = root / 'case.json'
        if not manifest_path.exists():
            continue  # Alex already has a native data/ seed and its own pilot format.
        manifest = read(manifest_path)
        if manifest.get('seedLayout') == 'data-profile-opportunities-v1':
            continue
        mapping = {}
        for key, old in manifest['initialDocuments'].items():
            new = 'data/profile/candidate.json' if key == 'profile' else 'data/profile/preferences/' + key + '.md'
            mapping[old] = new
            if key == 'profile':
                source = checked(root / old)
                save(root / new, {'schemaVersion': 'memory-case-candidate-v1', 'fictional': True,
                                  'name': manifest['candidate'], 'profileMarkdown': source.read_text(encoding='utf8')})
                source.unlink()  # Exact source retained in the JSON field; no fact conversion.
            else:
                move(root / old, root / new)
        mapping[manifest['resume']] = 'data/profile/resume.md'
        move(root / manifest['resume'], root / mapping[manifest['resume']])
        for field in ['siteCatalog', 'siteForms', 'interviewPackets']:
            old = manifest[field]
            mapping[old] = 'data/opportunities/' + Path(old).name
            move(root / old, root / mapping[old])
        provenance = root / 'site/source-provenance.json'
        if provenance.exists():
            move(provenance, root / 'data/opportunities/source-provenance.json')
        for path in [manifest_path, root / manifest['checkpoints'], root / manifest['leakageAudit']]:
            value = rewrite(read(path), mapping)
            if path == manifest_path:
                value['seedLayout'] = 'data-profile-opportunities-v1'
            save(path, value)
        for path in root.glob('*.md'):
            text = path.read_text(encoding='utf8')
            for old, new in mapping.items():
                text = text.replace(old, new)
            path.write_text(text, encoding='utf8')
        for name in ['initial', 'site']:
            path = checked(root / name)
            if path.exists() and not any(path.iterdir()):
                path.rmdir()
        journal['caseSeeds'].append({'caseId': manifest['caseId'], 'pathMapping': mapping})
        save(JOURNAL, journal)
    for source, target in plan:
        existing = next((entry for entry in journal['runMoves'] if entry['from'] == str(source.relative_to(ROOT)).replace('\\', '/')), None)
        if existing:
            continue
        before = digest_tree(source)
        retained = False
        try:
            move(source, target)
        except PermissionError:
            # A user-open file may prohibit a directory rename. Preserve that original bundle.
            if target.exists():
                raise
            shutil.copytree(checked(source), checked(target))
            retained = True
        after = digest_tree(target)
        if before != after:
            raise ValueError('file_changed_during_move:' + str(target))
        # Re-home mutable controller storage; captures, replies and exported packets stay byte-identical.
        inner = {}
        for name in ['study-run.json', 'memory', 'evaluation.json']:
            if (target / name).exists():
                destination = target / 'data/runtime' / name
                move(target / name, destination)
                inner[name] = str(destination.relative_to(target))
        journal['runMoves'].append({'from': str(source.relative_to(ROOT)).replace('\\', '/'),
                                    'to': str(target.relative_to(ROOT)).replace('\\', '/'),
                                    'verifiedUnchangedFiles': len(before), 'contentHashes': before, 'innerPathMapping': inner,
                                    'retainedLegacyCopy': retained})
        save(JOURNAL, journal)
    journal['complete'] = True
    for entry in journal['runMoves']:
        target = checked(ROOT / entry['to'])
        if (target / 'case-source').exists():
            move(target / 'case-source', target / 'results/case-source')
            entry['innerPathMapping']['case-source'] = 'results/case-source'
    save(JOURNAL, journal)
    # Current docs/commands are updated, but verbatim historical evidence is never rewritten.
    replacements = {m['from']: m['to'] for m in journal['runMoves']}
    candidates = [ROOT / 'README.md', *list((ROOT / 'docs').glob('*.md'))]
    for path in candidates:
        text = path.read_text(encoding='utf8')
        updated = text
        for old, new in sorted(replacements.items(), key=lambda item: len(item[0]), reverse=True):
            if new not in updated:
                updated = updated.replace(old, new)
        if text != updated:
            path.write_text(updated, encoding='utf8')
    print(json.dumps({'movedRuns': len(journal['runMoves']), 'caseSeeds': len(journal['caseSeeds']),
                      'verifiedFiles': sum(m['verifiedUnchangedFiles'] for m in journal['runMoves']),
                      'journal': str(JOURNAL.relative_to(ROOT))}))

if __name__ == '__main__':
    main()
