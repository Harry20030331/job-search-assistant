import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** New runs use data/runtime; existing flat pilot roots remain readable. */
export function runtimeFile(root: string, name: string) {
  const current = join(root, 'data', 'runtime', name);
  const legacy = join(root, name);
  return existsSync(current) || !existsSync(legacy) ? current : legacy;
}
export function memoryDirectory(root: string) {
  return runtimeFile(root, 'study-run.json') === join(root, 'study-run.json')
    ? join(root, 'memory') : join(root, 'data', 'runtime', 'memory');
}
