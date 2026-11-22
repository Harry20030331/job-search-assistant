"""Offline tests for source fidelity and deterministic benchmark sampling."""
import hashlib
import json
from pathlib import Path
import unittest
from import_simplify_jobs import build_pool, canonical_url, choose_rows, extract_rows


def row(company, title, url, location="Seattle, WA", age="1d"):
    return f'<tr><td>{company}</td><td>{title}</td><td>{location}</td><td><a href="{url}"><img alt="Apply"></a></td><td>{age}</td></tr>'


class ImportTests(unittest.TestCase):
    def test_company_continuation_closed_filter_and_source_lines(self):
        text = '## 💻 Software Engineering New Grad Roles\n<table>\n' + row('🔥 Example &amp; Co', 'Engineer 🔒', 'https://ats.invalid/jobs/old') + '\n' + row('↳', 'Junior Engineer 🛂', 'https://ats.invalid/jobs/new') + '\n</table>\n'
        rows = extract_rows(text)
        self.assertEqual(rows[1]['company'], 'Example & Co')
        self.assertTrue(rows[1]['markers']['noSponsorship'])
        self.assertEqual(rows[1]['sourceLines'], {'start': 4, 'end': 4})
        selected, audit = choose_rows(rows, count=1)
        self.assertEqual(selected[0]['applicationUrl'], 'https://ats.invalid/jobs/new')
        self.assertEqual(audit['excluded']['source_marked_closed'], 1)

    def test_hidden_locations_are_kept_without_collapsed_summary(self):
        location = '<details><summary>2 locations</summary>Seattle, WA</br>New York, NY</details>'
        text = '## 💻 Software Engineering New Grad Roles\n<table>' + row('Company', 'Engineer 🇺🇸 🎓', 'https://ats.invalid/job/1', location) + '</table>'
        parsed = extract_rows(text)[0]
        self.assertEqual(parsed['locations'], ['Seattle, WA', 'New York, NY'])
        self.assertTrue(parsed['markers']['usCitizenshipRequired'])
        self.assertTrue(parsed['markers']['advancedDegreeRequired'])
        self.assertEqual(parsed['title'], 'Engineer')

    def test_url_identity_removes_only_known_tracking_and_preserves_requisition_keys(self):
        original = 'https://ATS.invalid/jobs?gh_jid=123&utm_source=Simplify&ref=Simplify#apply'
        self.assertEqual(canonical_url(original), 'https://ats.invalid/jobs?gh_jid=123')
        self.assertNotEqual(canonical_url(original), canonical_url(original.replace('123', '124')))
        self.assertEqual(canonical_url('https://ats.invalid/job?ref=required'), 'https://ats.invalid/job?ref=required')

    def test_duplicate_and_ineligible_rows_cannot_fill_the_pool(self):
        rows = extract_rows('## 💻 Software Engineering New Grad Roles\n<table>' + ''.join([
            row('A', 'Engineer', 'https://ats.invalid/1?utm_source=x'),
            row('A', 'Engineer', 'https://ats.invalid/1?utm_source=y'),
            row('B', 'Intern', 'https://ats.invalid/2'),
            row('C', 'Senior Engineer', 'https://ats.invalid/3'),
        ]) + '</table>')
        selected, audit = choose_rows(rows, count=1)
        self.assertEqual(len(selected), 1)
        self.assertEqual(audit['excluded']['duplicate_application_url'], 1)
        self.assertEqual(audit['excluded']['internship_title'], 1)
        self.assertEqual(audit['excluded']['explicit_senior_title'], 1)
        with self.assertRaisesRegex(ValueError, 'insufficient_unique'):
            choose_rows(rows, count=2)

    def test_ids_are_url_stable_and_missing_details_stay_unknown(self):
        text = '## 💻 Software Engineering New Grad Roles\n<table>' + row('A', 'Engineer', 'https://ats.invalid/1') + '</table>'
        first = build_pool(text, 'a' * 40, count=1)
        second = build_pool(text.replace('1d', '2d'), 'b' * 40, count=1)
        self.assertEqual(first['jobs'][0]['id'], second['jobs'][0]['id'])
        self.assertTrue(all(value is None for value in first['jobs'][0]['details'].values()))
        self.assertFalse(first['fictional'])
        self.assertFalse(first['jobs'][0]['benchmark']['caseReady'])
        with self.assertRaisesRegex(ValueError, 'full_source_commit'):
            build_pool(text, 'main', count=1)

    def test_actual_pinned_pool_reproduces_and_all_files_match_manifest(self):
        root = Path(__file__).resolve().parents[1] / 'job-pool' / 'simplify-new-grad-20261120'
        manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
        for item in manifest['files']:
            self.assertEqual(hashlib.sha256((root / item['filename']).read_bytes()).hexdigest(), item['sha256'])
        saved = json.loads((root / 'jobs.json').read_text(encoding='utf-8'))
        rebuilt = build_pool((root / 'source-readme.md').read_bytes().decode('utf-8'), saved['source']['commit'])
        self.assertEqual([j['id'] for j in saved['jobs']], [j['id'] for j in rebuilt['jobs']])
        self.assertEqual([j['canonicalApplicationUrl'] for j in saved['jobs']], [j['canonicalApplicationUrl'] for j in rebuilt['jobs']])
        self.assertEqual(len(saved['jobs']), 200)
        self.assertEqual(len({job['canonicalApplicationUrl'] for job in saved['jobs']}), 200)
        self.assertEqual(len({job['id'] for job in saved['jobs']}), 200)
        for job in saved['jobs']:
            self.assertIn(saved['source']['commit'], job['source']['permalink'])
            self.assertFalse(job['source']['markedClosed'])


if __name__ == '__main__':
    unittest.main()
