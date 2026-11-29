import { spawn } from 'node:child_process';
import { appendFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWriteStream } from 'node:fs';

/** Separate ephemeral, tool-disabled model process; never the task actor's conversation. */
let usageLog: string | undefined;
/** Optional per-run log of maintenance and judge model calls; one JSON line per call. Off unless set. */
export function setModelUsageLog(path: string | undefined) { usageLog = path; }
export async function localJsonModel(input: {prompt: string; schema: unknown; model: string; signal?: AbortSignal; purpose?: string}) {
  const directory = await mkdtemp(join(tmpdir(), 'memory-eval-judge-'));
  const schema = join(directory, 'schema.json'), output = join(directory, 'response.json');
  await writeFile(schema, JSON.stringify(input.schema), {mode: 0o600});
  const executable = process.env.CODEX_EXECUTABLE || (process.platform === 'win32' ? 'codex.exe' : 'codex');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/(?:_API_KEY|_ACCESS_TOKEN|_SECRET|_PASSWORD)$/i.test(key)));
  const args = ['exec', '--model', input.model, '--ephemeral', '--ignore-user-config', '--skip-git-repo-check', '--sandbox', 'read-only', '--json', '-c', 'features.shell_tool=false', '-c', 'features.apps=false', '-c', 'features.plugins=false', '-c', 'features.multi_agent=false', '--output-schema', schema, '-o', output, '-'];
  if (process.platform === 'win32') args.splice(1, 0, '-c', 'windows.sandbox="elevated"');
  let events = '';
  await new Promise<void>((done, reject) => {
    const child = spawn(executable, args, {cwd: directory, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], signal: input.signal});
    child.stdout.pipe(createWriteStream(join(directory,'events.jsonl'), {mode:0o600}));
    child.stdout.on('data', chunk => { events += chunk; });
    child.stderr.pipe(createWriteStream(join(directory,'stderr.log'), {mode:0o600}));
    const timer = setTimeout(() => { child.kill(); reject(new Error('local_judge_timeout')); }, 600000);
    child.stdin.on('error', () => {});
    child.once('error', error => {clearTimeout(timer); reject(error);});
    // 'close' follows the end of stdout, so the final usage event is complete when it is read below.
    child.once('close', code => {clearTimeout(timer); code === 0 ? done() : reject(new Error('local_judge_exit:' + code + '; diagnostics:' + directory));});
    child.stdin.end(input.prompt);
  });
  // Retain local call files for debugging; do not put private judge material in source fixtures.
  if (usageLog) {
    const turns = events.split('\n').flatMap(line => { try { const event = JSON.parse(line); return event?.type === 'turn.completed' && event.usage ? [event.usage] : []; } catch { return []; } });
    const total = (field: string) => turns.length ? turns.reduce((sum, usage) => sum + (usage[field] ?? 0), 0) : null;
    await appendFile(usageLog, JSON.stringify({at: new Date().toISOString(), purpose: input.purpose ?? 'unspecified', model: input.model, inputTokens: total('input_tokens'), outputTokens: total('output_tokens')}) + '\n', {mode: 0o600});
  }
  return JSON.parse(await readFile(output, 'utf8'));
}

export const reviewSchema = {
  type: 'object', additionalProperties: false, required: ['reason', 'edits'],
  properties: {reason: {type:'string'}, edits: {type:'array', items: {
    type:'object', additionalProperties:false, required:['document','before','after','sources'],
    properties: {document:{type:'string',enum:['job-selection','application-answers','interview-preparation']}, before:{type:'string'}, after:{type:'string'}, sources:{type:'array',minItems:1,items:{type:'string'}}}
  }}}
};
