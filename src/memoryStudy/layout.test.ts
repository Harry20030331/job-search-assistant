import { mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { MemoryPilot } from './pilot.js';
import { loadStudyCase } from './caseLoader.js';
import { runtimeFile, memoryDirectory } from './layout.js';
const parents: string[] = [];
afterEach(async () => {
  for (const parent of parents.splice(0)) {
    if (dirname(parent) !== resolve(tmpdir()) || !basename(parent).startsWith('memory-layout-test-')) throw Error('unsafe_test_cleanup');
    await rm(parent, {recursive:true,force:true});
  }
});
async function setup() {
  const parent=await mkdtemp(join(tmpdir(),'memory-layout-test-'));parents.push(parent);
  const root=join(parent,'run');
  const pilot=await MemoryPilot.initialize(root,resolve('evaluation/cases/noah'),'infrastructure-test');
  return {root,pilot};
}
test('case facts decode from the data seed and new runs separate working data from results',async()=>{
  const source=resolve('evaluation/cases/noah');
  const data=await loadStudyCase(source);
  const profile=JSON.parse(await readFile(join(source,'data/profile/candidate.json'),'utf8'));
  expect(data.documents.profile).toBe(profile.profileMarkdown);
  const {root,pilot}=await setup();
  expect(runtimeFile(root,'study-run.json')).toBe(join(root,'data/runtime/study-run.json'));
  await expect(readFile(join(root,'study-run.json'))).rejects.toMatchObject({code:'ENOENT'});
  const first=await pilot.next('synthetic-layout-S1');
  expect(first).toHaveProperty('user');
  await pilot.record({assistant:'Synthetic layout fixture response, not a performance sample.'});
  await pilot.next();await pilot.record({assistant:'Synthetic layout fixture continuation.'});
  await pilot.close({baseRevision:0,reason:'Infrastructure layout test; no model called.',edits:[]});
  const session=JSON.parse(await readFile(join(root,'data/sessions/S1.json'),'utf8'));
  expect(session.turns).toHaveLength(2);expect(session).not.toHaveProperty('token');
  const progress=JSON.parse(await readFile(join(root,'data/opportunities/progress.json'),'utf8'));
  expect(progress.projection).toBe(true);expect(progress.currentDrafts).toEqual([]);
  expect(await readFile(join(root,'results/output-S1-T1.json'),'utf8')).toContain('Synthetic layout fixture response');
},60000);
test('legacy flat controller and memory roots remain readable without rewriting evidence',async()=>{
  const {root}=await setup();
  await rename(join(root,'data/runtime/study-run.json'),join(root,'study-run.json'));
  await rename(join(root,'data/runtime/memory'),join(root,'memory'));
  const before=await readFile(join(root,'study-run.json'),'utf8');
  expect(memoryDirectory(root)).toBe(join(root,'memory'));
  expect(await new MemoryPilot(root).status()).toMatchObject({phase:'next',recordedTurns:0});
  expect(await readFile(join(root,'study-run.json'),'utf8')).toBe(before);
},60000);
