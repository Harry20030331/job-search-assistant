#!/usr/bin/env node
// Test double for the `codex` executable. It never calls a model: it emits the documented
// `codex exec --json` event shapes so the dispatcher's parsing and file handling can be exercised.
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const args = process.argv.slice(2);
const flag = name => { const at = args.indexOf(name); return at < 0 ? undefined : args[at + 1]; };
const at = args.indexOf('resume');
const emit = event => process.stdout.write(JSON.stringify(event) + '\n');
let prompt = at >= 0 ? args[at + 2] : '';
if (at < 0) for await (const chunk of process.stdin) prompt += chunk;
if (process.env.FAKE_CODEX_LOG) await appendFile(process.env.FAKE_CODEX_LOG, JSON.stringify({ args, cwd: process.cwd(), prompt: prompt.slice(0, 200) }) + '\n');
const announced = at >= 0 ? args[at + 1] : 'thread-' + randomUUID();
emit({ type: 'thread.started', thread_id: announced });
if (at < 0 && !flag('--output-schema')) await writeFile(join(tmpdir(), 'fake-codex-turns-' + announced.replace(/[^\w-]/g, '')), '1');
emit({ type: 'turn.started' });
if (process.env.FAKE_CODEX_RECONNECT) emit({ type: 'error', message: 'Reconnecting... 2/5 (stream disconnected before completion: tls handshake eof)' });
let reply = 'ready';
const schema = flag('--output-schema');
if (schema) {
  const required = JSON.parse(await readFile(schema, 'utf8')).required ?? [];
  reply = JSON.stringify(required.includes('summary') ? { summary: 'Fake summary with the Saffron marker.' } : { reason: 'Fake review: nothing reusable.', edits: [] });
} else {
  const brief = /request-[\w-]+\.json/.exec(prompt), command = /curl -s (http:\/\/127\.0\.0\.1:\d+\/\S+)/.exec(prompt);
  if (command) {
    if (prompt.includes('seq 1 20')) for (let i = 0; i < 20; i++) await fetch(new URL('/p', command[1]), { method: 'POST', body: 'x' });
    reply = (await (await fetch(command[1])).text()).trim();
    emit({ type: 'item.completed', item: { id: 'item_1', type: 'command_execution', command: 'curl -s ' + command[1], aggregated_output: reply, exit_code: 0, status: 'completed' } });
  } else if (brief) {
    const packet = JSON.parse(await readFile(brief[0], 'utf8'));
    if (process.env.FAKE_CODEX_FAIL_ON === packet.sessionId + '-' + packet.turnId) { emit({ type: 'turn.failed', error: { message: 'fake failure' } }); process.exit(1); }
    if (packet.siteInterface && packet.currentState?.type === 'screening') {
      const body = { operation: 'decide', requestId: 'fake-' + packet.sessionId, decisions: [{ jobId: packet.currentState.jobs[0].id, disposition: 'shortlist', reason: 'Marigold fixture reason.' }] };
      const result = await (await fetch(packet.site + '/api/action', { method: 'POST', body: JSON.stringify(body) })).text();
      emit({ type: 'item.completed', item: { id: 'item_1', type: 'command_execution', command: 'curl -s -X POST ' + packet.site + '/api/action', aggregated_output: result, exit_code: 0, status: 'completed' } });
    }
    reply = 'Fake actor handled ' + packet.sessionId + '/' + packet.turnId + ' (Quillon).';
  }
}
emit({ type: 'item.completed', item: { id: 'item_9', type: 'agent_message', text: reply } });
// Like the real CLI, usage is a running total for the thread, kept here in a small file per thread.
const thread = at >= 0 ? args[at + 1] : undefined, counter = thread && join(tmpdir(), 'fake-codex-turns-' + thread.replace(/[^\w-]/g, ''));
let turns = 1;
if (schema) turns = 1; else if (counter) { try { turns = Number(await readFile(counter, 'utf8')) + 1; } catch {} await writeFile(counter, String(turns)); }
emit({ type: 'turn.completed', usage: { input_tokens: 100 * turns, cached_input_tokens: 40, output_tokens: 7 * turns, reasoning_output_tokens: 0 } });
if (flag('-o')) await writeFile(flag('-o'), reply);
