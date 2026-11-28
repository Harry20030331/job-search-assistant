import json
from pathlib import Path
import unittest
ROOT=Path(__file__).resolve().parents[1]/'cases'/'noah'
def read(name):return json.loads((ROOT/name).read_text(encoding='utf8'))
def profile():
 value=read('case.json')['initialDocuments']['profile'];path=ROOT/value
 return json.loads(path.read_text(encoding='utf8'))['profileMarkdown'] if path.suffix=='.json' else path.read_text(encoding='utf8')
def site(name):return str(Path(read('case.json')['siteCatalog']).parent/name)

class NoahAuthoringTests(unittest.TestCase):
 def test_application_targets_and_explicit_relocation(self):
  trace=read('controller/trace.json');targets=[s['jobIds'][0] for s in trace['sessions'] if s['type']=='application']
  self.assertEqual(targets,['SJNG-5E5E61EF222D','SJNG-1D1388C81B48','SJNG-F2342C432AAB'])
  user=trace['sessions'][0]['turns'][1]['user'];self.assertIn('Twitch role specifically',user);self.assertIn('not blanket relocation',user)
  text=profile();self.assertIn('June 2026',text);self.assertIn('Java and Go',text)
 def test_corrected_project_evidence_is_not_in_initial_inputs(self):
  for text in [profile(),(ROOT/read('case.json')['resume']).read_text(encoding='utf8')]:
   self.assertNotIn('31 retry',text)
  trace=read('controller/trace.json');self.assertIn('31 retry tests',trace['sessions'][2]['turns'][1]['user'])
 def test_screening_is_relevant_and_update_has_an_actual_target(self):
  source=read(site('source-provenance.json'))['jobs'];self.assertTrue(all(j['listing']['category']=='software-engineering' for j in source))
  trace=read('controller/trace.json');self.assertIn('SJNG-C3D466778572',trace['sessions'][5]['jobIds'])
  jobs={j['id']:j for j in read(read('case.json')['siteCatalog'])['jobs']};self.assertIn('Chicago',jobs['SJNG-C3D466778572']['city'])
 def test_case_clarifications_are_backed_by_captured_text(self):
  source={j['jobId']:j for j in read(site('source-provenance.json'))['jobs']}
  for job,field in [('SJNG-1D1388C81B48','workLocationTerms'),('SJNG-F2342C432AAB','city')]:
   metadata=source[job]['fields'][field];self.assertEqual(metadata['origin'],'employer-observed');self.assertIn(metadata['evidenceExcerpt'],source[job]['jobDescription'])

if __name__=='__main__':unittest.main()
