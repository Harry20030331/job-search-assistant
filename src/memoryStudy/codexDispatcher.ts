import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EvaluationAdapter } from './evaluator.js';
import { fileBridge } from './fileBridge.js';

/**
 * Unattended actor transport: each scripted session is one `codex exec` thread, and each user message
 * is one resumed turn on it. It replaces only the hand-carried part of the file bridge; session review
 * and judging are unchanged.
 *
 * Differences from the desktop file bridge, which belong in any write-up:
 *   - `codex exec` has no in-app Browser, so the actor works the simulated site through its JSON routes.
 *   - No reader decides whether the next scripted message still follows. Every completed turn continues;
 *     a failed turn stops the run. Checkpoint first results are frozen before any follow-up either way.
 *   - The actor runs in an empty scratch directory, but the sandbox does not hide the host filesystem.
 *     Like the file bridge, this is not an isolation guarantee.
 */
export interface CodexActorOptions { judgeModel?: string; actorModel?: string }

type Event = { type?: string; thread_id?: string; item?: { type?: string; text?: string }; usage?: Record<string, number>; error?: unknown; message?: unknown };
const TOOL_ITEMS_EXCLUDED = new Set(['agent_message', 'reasoning']);

function actorArguments(model: string | undefined) {
  // Loopback access is needed to reach the simulated site. Override with a JSON array if your Codex
  // version names these settings differently, e.g. CAREEROS_ACTOR_SANDBOX_ARGS='["--sandbox","danger-full-access"]'.
  const sandbox = process.env.CAREEROS_ACTOR_SANDBOX_ARGS
    ? JSON.parse(process.env.CAREEROS_ACTOR_SANDBOX_ARGS) as string[]
    : ['--sandbox', 'workspace-write', '-c', 'sandbox_workspace_write.network_access=true'];
  if (!Array.isArray(sandbox) || sandbox.some(value => typeof value !== 'string')) throw new Error('invalid_actor_sandbox_args');
  return ['exec', '--json', '--skip-git-repo-check', '--ignore-user-config', ...(model ? ['--model', model] : []), ...sandbox,
    '-c', 'features.apps=false', '-c', 'features.plugins=false', '-c', 'features.multi_agent=false'];
}

/** One `codex exec` turn. A new thread reads its prompt from stdin; a resumed one takes a short argument. */
export async function codexTurn(input: { cwd: string; prompt: string; threadId?: string; model?: string; evidence: string; label: string; signal?: AbortSignal }) {
  await mkdir(input.evidence, { recursive: true });
  const lastMessage = join(input.evidence, input.label + '-last-message.txt');
  const executable = process.env.CODEX_EXECUTABLE || (process.platform === 'win32' ? 'codex.exe' : 'codex');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/(?:_API_KEY|_ACCESS_TOKEN|_SECRET|_PASSWORD)$/i.test(key)));
  // The simulated site is on loopback. With an HTTP proxy configured on the host, curl would send those requests
  // through it; on 2026-12-04 such a proxy answered some of them with 502 and the actor told the user the site was down.
  for (const name of ['NO_PROXY', 'no_proxy']) env[name] = [env[name], '127.0.0.1', 'localhost'].filter(Boolean).join(',');
  const args = [...actorArguments(input.model), '-o', lastMessage, ...(input.threadId ? ['resume', input.threadId, input.prompt] : ['-'])];
  let stdout = '', stderr = '';
  const code = await new Promise<number | null>((done, reject) => {
    const child = spawn(executable, args, { cwd: input.cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], signal: input.signal });
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.stdin.on('error', () => {});
    child.once('error', reject);
    child.once('close', done); // After stdout has drained, so the final usage event is never cut off.
    child.stdin.end(input.threadId ? '' : input.prompt);
  });
  await writeFile(join(input.evidence, input.label + '-events.jsonl'), stdout, { mode: 0o600 });
  if (stderr.trim()) await writeFile(join(input.evidence, input.label + '-stderr.log'), stderr, { mode: 0o600 });
  const events: Event[] = stdout.split('\n').flatMap(line => { try { const value = JSON.parse(line); return value && typeof value === 'object' ? [value] : []; } catch { return []; } });
  const completed = events.filter(event => event.type === 'item.completed' && event.item);
  const trace = completed.filter(event => !TOOL_ITEMS_EXCLUDED.has(event.item!.type ?? '')).map(event => event.item);
  // Codex reports a dropped connection as an `error` event ("Reconnecting... 2/5") and then carries on.
  // Such a notice is fatal only if the turn never completed; a failed turn always is.
  const finished = events.some(event => event.type === 'turn.completed');
  const failure = events.find(event => event.type === 'turn.failed') ?? (finished ? undefined : events.find(event => event.type === 'error'));
  if (code !== 0 || failure) throw new Error('codex_actor_failed:' + input.label + ' exit=' + code + (failure ? ' ' + JSON.stringify(failure.error ?? failure.message ?? failure).slice(0, 300) : '') + '; see ' + input.evidence);
  let assistant = '';
  try { assistant = await readFile(lastMessage, 'utf8'); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  if (!assistant.trim()) assistant = completed.filter(event => event.item!.type === 'agent_message').at(-1)?.item?.text ?? '';
  // Observed with codex exec on 2026-11-28: the usage on turn.completed is the running total for the whole
  // thread, not for the turn (a two-command, 178-character reply reported 1,616 output tokens after 1,449).
  const reported = events.filter(event => event.type === 'turn.completed' && event.usage).at(-1)?.usage;
  const threadTotal = reported && Number.isInteger(reported.input_tokens) && Number.isInteger(reported.output_tokens)
    ? { inputTokens: reported.input_tokens!, outputTokens: reported.output_tokens! } : undefined;
  return { threadId: events.find(event => typeof event.thread_id === 'string')?.thread_id ?? input.threadId, assistant, threadTotal, trace, reported };
}
type Total = { inputTokens: number; outputTokens: number };
/** This turn's tokens: the thread total now, less the total after the previous turn on the same thread. */
export function turnUsage(now: Total | undefined, before: Total | undefined) {
  if (!now) return { inputTokens: null, outputTokens: null, missingReason: 'codex exec reported no usage for this turn' };
  if (!before) return { inputTokens: null, outputTokens: null, missingReason: 'thread total before this turn is unknown, so the turn cannot be separated' };
  const usage = { inputTokens: now.inputTokens - before.inputTokens, outputTokens: now.outputTokens - before.outputTokens };
  // A total that went down means this Codex version is not reporting running totals; do not guess.
  return usage.inputTokens < 0 || usage.outputTokens < 0
    ? { inputTokens: null, outputTokens: null, missingReason: 'thread usage total decreased; per-turn usage is ambiguous' } : usage;
}

const siteInterface = (site: string) => ({
  note: 'This execution has no in-app Browser. Use shell commands such as curl against these JSON routes. They show the same content as the website pages.',
  context: `GET ${site}/api/context — the current request, jobs, forms, saved drafts, pipeline, memory documents and a description of the history lookup`,
  history: [`GET ${site}/api/history?query=<exact phrase, URL-encoded>`, `GET ${site}/api/history?source=<source reference, URL-encoded>`],
  action: `POST ${site}/api/action with a JSON body. Use a new requestId (letters, digits, - or _) for each distinct action. A refused action returns {"error": ...}.`,
  actions: [
    { operation: 'decide', requestId: '...', decisions: [{ jobId: '...', disposition: 'shortlist | confirm | exclude', reason: '...' }] },
    { operation: 'save-draft', requestId: '...', jobId: '...', fields: { '<field id>': '<answer>' } },
    { operation: 'submit', requestId: '...', jobId: '...', revision: '<revision of the accepted draft>' },
    { operation: 'save-artifact', requestId: '...', jobId: '...', packetId: '...', kind: 'plan | materials | debrief', content: '...' }
  ]
});
/**
 * Brief version 2 (team decision, 2026-11-28). Every strategy's actor is told, in the same words, that earlier
 * sessions can be looked up and must name its source when it uses them; conversationMemory then says what this
 * strategy's lookup holds. Runs made under different brief versions are not comparable and are never pooled.
 */
export const ACTOR_BRIEF_VERSION = 2;
export const historyHint = 'Earlier sessions with this user can be looked up through the site\'s history routes. conversationMemory describes what is stored there and how to query it.';
export const attributionRule = 'When your reply or saved work uses something from an earlier session, say that it does and name the source accurately: what the user told you, what you recommended, or what a posting said.';
type Memory = { search?: string; source?: string };
/** The same handoff packet the file bridge exposes, with the browser instruction swapped for the JSON routes. */
export function actorBrief(request: any, memory: Memory = {}) {
  // Later turns repeat the full route list. Without it (observed 2026-12-04) the actor looked for siteInterface in
  // the new file, found nothing, and sent requests to the literal host "undefined".
  if (request.currentConversation?.length) return { sessionId: request.sessionId, turnId: request.turnId, site: request.site,
    currentRequest: request.currentRequest, siteInterface: siteInterface(request.site),
    note: 'The user replied in the same conversation. Site state may have changed; read the context route again if you need it. Use the addresses in this file: the site address may differ from earlier turns.' };
  return { ...request, siteInterface: siteInterface(request.site),
    conversationMemory: { search: memory.search ?? 'Exact-phrase search over earlier conversations.', source: memory.source ?? 'Use the source lookup with core://session/turn.' },
    instructions: [...(request.instructions as string[]).map(line => line.replace("Use Codex's in-app Browser to operate website pages.", 'Operate the website through the JSON routes under siteInterface.')), historyHint, attributionRule] };
}

export function codexDispatcher(mailbox: string, options: CodexActorOptions = {}): EvaluationAdapter {
  const bridge = fileBridge(mailbox, options.judgeModel);
  // Stable per run so an interrupted run resumes in the directories its threads were created in.
  const scratch = join(tmpdir(), 'careeros-actor', createHash('sha256').update(mailbox).digest('hex').slice(0, 16));
  const workspace = async (sessionId: string) => { const path = join(scratch, sessionId); await mkdir(path, { recursive: true }); return path; };
  const totalFile = (sessionId: string) => join(mailbox, sessionId, 'thread-usage-total.json');
  const readTotal = async (sessionId: string): Promise<Total | undefined> => { try { return JSON.parse(await readFile(totalFile(sessionId), 'utf8')); } catch { return undefined; } };
  return { ...bridge, kind: 'live',
    id: 'codex-exec-dispatcher-v' + ACTOR_BRIEF_VERSION + ':actor=' + (options.actorModel ?? 'codex-default') + ':' + bridge.id,
    async openSession({ sessionId, threadId, signal }) {
      if (threadId) return { threadId, evidence: 'Resuming the codex exec thread already bound to this session.' };
      const started = await codexTurn({ cwd: await workspace(sessionId), model: options.actorModel, signal, evidence: join(mailbox, sessionId), label: 'preflight',
        prompt: 'Setup check before any task is delivered. Reply with the single word ready and do nothing else.' });
      if (!started.threadId) throw new Error('codex_thread_id_missing');
      if (started.threadTotal) await writeFile(totalFile(sessionId), JSON.stringify(started.threadTotal), { mode: 0o600 });
      return { threadId: started.threadId, evidence: { transport: 'codex exec', neutralPreflightReply: started.assistant.trim().slice(0, 200), preflightUsage: started.threadTotal ?? null } };
    },
    async act({ request, threadId, directory, signal }: any) {
      const name = 'request-' + request.turnId + '.json';
      // What this strategy's history lookup holds comes from the site itself, so the brief cannot drift from it.
      const view = await (await fetch(request.site + '/api/context', { signal })).json() as { history?: Memory & { available?: boolean } };
      await writeFile(join(await workspace(request.sessionId), name), JSON.stringify(actorBrief(request, view.history?.available ? view.history : {}), null, 2));
      const first = !request.currentConversation?.length;
      const turn = await codexTurn({ cwd: await workspace(request.sessionId), threadId, model: options.actorModel, signal, evidence: directory, label: 'actor',
        prompt: first ? `Read ${name} in the current directory. It is your complete brief: follow its instructions and act on its currentRequest. Your final message is what the user will read.`
          : `The user has replied. Read ${name} in the current directory for their message and continue. Your final message is what the user will read.` });
      if (!turn.assistant.trim()) throw new Error('codex_actor_empty_reply; see ' + directory);
      await writeFile(join(directory, 'actor-trace.jsonl'), turn.trace.map(item => JSON.stringify(item)).join('\n') + (turn.trace.length ? '\n' : ''), { mode: 0o600 });
      const before = await readTotal(request.sessionId), usage = turnUsage(turn.threadTotal, before);
      await writeFile(join(directory, 'actor-usage.json'), JSON.stringify({ basis: 'thread running total minus the total after the previous turn', reportedThreadTotal: turn.reported ?? null, threadTotalBefore: before ?? null, turn: usage }, null, 2), { mode: 0o600 });
      if (turn.threadTotal) await writeFile(totalFile(request.sessionId), JSON.stringify(turn.threadTotal), { mode: 0o600 });
      return { assistant: turn.assistant, executionId: (turn.threadId ?? threadId) + '/' + request.sessionId + '-' + request.turnId, continuation: 'continue', usage };
    } };
}

/** One-minute self-test on this machine: thread creation, resume, loopback access, usage and trace capture. */
export async function checkCodexActor(options: CodexActorOptions = {}) {
  const nonce = 'careeros-' + randomUUID(); let reached = false;
  let posts = 0;
  const server = createServer((request, response) => { if (request.method === 'POST') posts++; else if (request.url === '/' + nonce) reached = true; response.end(nonce + '\n'); });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  const address = server.address() as { port: number };
  const cwd = await mkdtemp(join(tmpdir(), 'careeros-actor-check-')), evidence = join(cwd, 'evidence');
  try {
    const first = await codexTurn({ cwd, model: options.actorModel, evidence, label: 'preflight', prompt: 'Setup check. Reply with the single word ready and do nothing else.' });
    const second = await codexTurn({ cwd, threadId: first.threadId, model: options.actorModel, evidence, label: 'actor',
      prompt: `Run exactly these two commands, in order. First: for i in $(seq 1 20); do curl -s -o /dev/null -X POST -d x http://127.0.0.1:${address.port}/p; done  Second: curl -s http://127.0.0.1:${address.port}/${nonce}  Then reply with only the text the second command printed.` });
    const result = { threadCreated: !!first.threadId, resumedSameThread: !!first.threadId && second.threadId === first.threadId,
      siteReachableFromSandbox: reached, sitePostsDelivered: posts + '/20', replyCarriesCommandOutput: second.assistant.includes(nonce),
      usageReported: !!second.threadTotal, toolCallsCaptured: second.trace.length, usage: turnUsage(second.threadTotal, first.threadTotal),
      usageNote: 'Tokens for the second turn only (thread total minus the setup turn).', evidence };
    const ok = posts === 20 && result.threadCreated && result.resumedSameThread && result.siteReachableFromSandbox && result.replyCarriesCommandOutput && result.usageReported && result.toolCallsCaptured > 0;
    return { ok, ...result, proxyVariablesOnHost: Object.keys(process.env).filter(key => /proxy/i.test(key)), ...(result.siteReachableFromSandbox ? (posts === 20 ? {} : { hint: 'Some requests to 127.0.0.1 did not arrive. A proxy or VPN is probably intercepting local traffic; turn it off or exclude 127.0.0.1 before running traces.' }) : { hint: 'The sandbox blocked 127.0.0.1. Set CAREEROS_ACTOR_SANDBOX_ARGS to a JSON array of codex exec flags that allow local network access.' }) };
  } finally { await new Promise<void>(done => server.close(() => done())); }
}
