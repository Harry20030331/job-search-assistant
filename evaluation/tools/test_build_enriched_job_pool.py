import hashlib
import json
from pathlib import Path
import unittest
from build_enriched_job_pool import usable, sections, experience_minimum


class EnrichmentTests(unittest.TestCase):
    def test_experience_ranges_use_the_lower_bound(self):
        for text, expected in [('0-2+ years of experience', 0), ('0\u20132 years of professional experience', 0), ('3 to 5 years of experience', 3), ('1+ year of relevant experience', 1)]:
            value, quote = experience_minimum(text)
            self.assertEqual(value, expected)
            self.assertEqual(quote, text)
        self.assertEqual(experience_minimum('Experience with SQL.'), (None, None))
    def test_stale_and_wrong_identity_pages_are_not_jds(self):
        job={'applicationUrl':'https://jobs.invalid/company/123/application?utm_source=x'}
        record={'status':'rendered','finalUrl':'https://jobs.invalid/company/123','text':'Requirements\n'+('Relevant experience. '*100)}
        self.assertTrue(usable(job,record))
        self.assertFalse(usable(job,{**record,'status':'navigation-stalled-on-previous-page'}))
        self.assertFalse(usable(job,{**record,'finalUrl':'https://jobs.invalid/company/456'}))
        self.assertFalse(usable(job,{**record,'text':"The page you are looking for doesn't exist."}))

    def test_similar_jobs_do_not_supply_requirements(self):
        text='Responsibilities\nBuild APIs.\nRequirements\nPython.\nSimilar Jobs\nSenior Director\nRequirements\n20 years experience.'
        main,parts=sections(text)
        self.assertNotIn('20 years',main)
        self.assertNotIn('20 years',json.dumps(parts))

    def test_actual_catalog_and_provenance_are_complete(self):
        root=Path(__file__).resolve().parents[1]/'job-pool'/'simplify-derived-simulation-20261120-v4'
        manifest=json.loads((root/'manifest.json').read_text(encoding='utf8'))
        for file in manifest['files']:
            self.assertEqual(hashlib.sha256((root/file['filename']).read_bytes()).hexdigest(),file['sha256'])
        jobs=json.loads((root/'jobs.json').read_text(encoding='utf8'))['jobs']
        forms=json.loads((root/'forms.json').read_text(encoding='utf8'))['forms']
        provenance=json.loads((root/'provenance.json').read_text(encoding='utf8'))['jobs']
        self.assertEqual(len(jobs),200);self.assertEqual(len(forms),200);self.assertEqual(len(provenance),200)
        self.assertEqual({j['id'] for j in jobs},{f['jobId'] for f in forms})
        self.assertEqual({j['id'] for j in jobs},{p['jobId'] for p in provenance})
        for job,p in zip(jobs,provenance):
            self.assertIn('.invalid/',job['url'])
            self.assertTrue(p['allVisits'])
            for name,field in p['fields'].items():
                self.assertEqual(field['value'],job[name])
                if field['origin']=='employer-observed':self.assertIn('evidenceExcerpt',field)
            if p['jdStatus']=='matched-readable':
                self.assertTrue(p['jobDescription']);self.assertTrue(p['employerEvidence'])
            else:self.assertIsNone(p['jobDescription'])
        self.assertEqual(sum(p['jdStatus']=='matched-readable' for p in provenance),manifest['counts']['matchedReadableJd'])


if __name__=='__main__':unittest.main()
