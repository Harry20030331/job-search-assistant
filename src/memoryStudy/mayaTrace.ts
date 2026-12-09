import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson } from './evaluator.js';
import { runtimeFile } from './layout.js';

export async function selectMayaTrace(runs: string, fingerprint: string, bundled = join(runs, '../../evidence/maya-dreaming')) {
  const reference = join(runs, 'core-auto-001');
  try {
    await access(runtimeFile(reference, 'study-run.json'));
    return reference;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  let source: string | undefined;
  let latest = '';
  for (const entry of await readdir(runs, {withFileTypes: true})) {
    if (!entry.isDirectory() || !entry.name.startsWith('full-')) continue;
    const root = join(runs, entry.name, 'run');
    let completion;
    try {
      completion = await readJson(join(root, 'results/evaluation-completion.json'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    if (completion.phase === 'complete' && completion.fingerprint === fingerprint &&
        completion.completedAtUtc > latest) {
      source = root;
      latest = completion.completedAtUtc;
    }
  }
  if (source) return source;
  try {
    const trace = await readJson(runtimeFile(bundled, 'study-run.json'));
    if (trace.data.fingerprint === fingerprint && trace.cursor.phase === 'complete') return bundled;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  throw Error('Saved Maya trace unavailable. Restore evaluation/evidence/maya-dreaming or place the original core-auto-001 directory under evaluation/runs/maya/.');
}
