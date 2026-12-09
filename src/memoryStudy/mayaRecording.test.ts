import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { selectMayaTrace } from './mayaTrace.js';

test('judge selects the original recording first and ignores incomplete local collections', async () => {
  const runs = await mkdtemp(join(tmpdir(), 'maya-selection-'));
  const bundled = join(runs, 'bundled');
  try {
    await mkdir(join(runs, 'full-interrupted/run'), {recursive: true});
    await expect(selectMayaTrace(runs, 'case', bundled)).rejects.toThrow('original core-auto-001');
    await mkdir(bundled);
    await writeFile(join(bundled, 'study-run.json'), JSON.stringify({data:{fingerprint:'case'}, cursor:{phase:'complete'}}));
    expect(await selectMayaTrace(runs, 'case', bundled)).toBe(bundled);
    await expect(selectMayaTrace(runs, 'different', bundled)).rejects.toThrow('Saved Maya trace unavailable');
    for (const [folder, fingerprint, completedAtUtc] of [
      ['full-first','case','2026-12-01'], ['full-second','case','2026-12-02'], ['full-other','other','2026-12-03']
    ] as const) {
      const results = join(runs, folder, 'run/results');
      await mkdir(results, {recursive: true});
      await writeFile(join(results, 'evaluation-completion.json'), JSON.stringify({phase:'complete', fingerprint, completedAtUtc}));
    }
    expect(await selectMayaTrace(runs, 'case', bundled)).toBe(join(runs, 'full-second/run'));
    const original = join(runs, 'core-auto-001');
    await mkdir(join(original, 'data/runtime'), {recursive: true});
    await writeFile(join(original, 'data/runtime/study-run.json'), '{}');
    expect(await selectMayaTrace(runs, 'case', bundled)).toBe(original);
  } finally {
    await rm(runs, {recursive:true, force:true});
  }
});
