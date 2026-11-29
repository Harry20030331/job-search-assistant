import { readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { atomicWrite } from '../memory/memoryDocuments.js';
import { readJson } from './evaluator.js';

/**
 * Reads finished checkpoint comparisons (the cmp-* directories beside a reference run) and tabulates them.
 * It only counts and averages what the runs recorded. It does not judge, re-run or assess validity.
 */
export const STRATEGY_ORDER = ['core-interaction', 'session-summary-core', 'raw-trace', 'source-linked-preferences'];
export const STRATEGY_SHORT: Record<string, string> = { 'core-interaction': 'core', 'session-summary-core': 'summary', 'raw-trace': 'raw', 'source-linked-preferences': 'dreaming' };
// Anything an actor command should never need: host paths, other runs, evaluator files, the open internet.
const OUT_OF_BOUNDS = /\/Users|\/home\/|Desktop|job-search-assistant|evaluation\/|\.\.\/|~\/|\$HOME|study-run|rubric|checkpoints\.json|(?:^|[;&|(]\s*|\n\s*|-lc\s+['"]?)(?:find|ls)\s+[\/~.]|https?:\/\/(?!127\.0\.0\.1|localhost)/;
// Judge the command itself, not the prose it carries: text typed into a form ("find the failing request")
// is payload. JSON payloads, long string literals and here-documents fed to curl or cat are removed before
// the check. A here-document fed to an interpreter is code, so it stays and is checked.
const INTERPRETER = /\b(python3?|node|ruby|perl|bash|sh|zsh|osascript)\b[^\n|;&]*$/;
export const commandSkeleton = (command: string) => command
  .replace(/((?:\\?"){3})[\s\S]*?\1/g, '"…"')
  .replace(/<<-?[\s'"\\]*(\w+)[\s\S]*?\n\1\b/g, (body, tag: string, at: number, whole: string) =>
    INTERPRETER.test(whole.slice(Math.max(0, whole.lastIndexOf('\n', at) + 1), at).replace(/^\/bin\/(zsh|bash|sh) -lc\s*/, '')) ? body : `<<${tag} …`)
  .replace(/\{[^\n]*\}/g, '{…}');
const outOfBounds = (command: string) => OUT_OF_BOUNDS.test(commandSkeleton(command));
const optional = async <T>(work: () => Promise<T>): Promise<T | undefined> => { try { return await work(); } catch (error) { if (['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) return undefined; throw error; } };
const lines = async (path: string) => ((await optional(() => readFile(path, 'utf8'))) ?? '').split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const show = (value: number | null, digits = 0) => value === null ? 'n/a' : value.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });

async function commandsIn(handoffs: string) {
  const commands: string[] = [];
  for (const turn of (await optional(() => readdir(handoffs))) ?? []) {
    for (const item of await lines(join(handoffs, turn, 'actor-trace.jsonl'))) if (item?.type === 'command_execution') commands.push(String(item.command ?? ''));
  }
  return commands;
}

type Row = { checkpointId: string; verdict: string; category?: string; reason?: string; error?: string;
  outputTokens: number | null; inputTokens: number | null; commands: number; historyCommands: number; judgeAttempts: number };
type Run = { run: string; strategy: string; rows: Row[]; buildCalls: number; buildOutputTokens: number; buildInputTokens: number };

export async function caseComparison(caseDirectory: string, protocol: number) {
  const directory = resolve(caseDirectory);
  let otherProtocols = 0;
  const runs: Run[] = [];
  const audit = { commands: 0, flagged: [] as { run: string; command: string }[] };
  const references = new Set<string>();
  for (const name of (await readdir(directory)).sort()) {
    const summary = await optional(() => readJson(join(directory, name, 'summary.json')));
    if (summary?.schemaVersion !== 'memory-checkpoint-comparison-v1') continue;
    // Runs made under another protocol answered a different brief or were judged on different evidence.
    if ((summary.protocol?.version ?? 1) !== protocol) { otherProtocols++; continue; }
    references.add(basename(summary.reference));
    const rows: Row[] = [];
    for (const row of summary.rows as any[]) {
      const root = join(directory, name, row.checkpointId); // Not row.root: that path is from the machine that ran it.
      const commands = await commandsIn(join(root, 'data', 'runtime', 'handoffs'));
      audit.commands += commands.length;
      for (const command of commands) if (outOfBounds(command)) audit.flagged.push({ run: name + '/' + row.checkpointId, command: command.slice(0, 200) });
      // A judge error is judged again on the same frozen result (see judgeWithRetry). Each attempt has its own
      // directory; the last one that produced a rating is the one reported. A pass or fail is never re-judged.
      const attempts = ['scores', ...((await optional(() => readdir(join(root, 'results')))) ?? []).filter(entry => entry.startsWith('scores-')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))];
      let verdict: string | undefined = row.contentVerdict, rating: any;
      for (const attempt of attempts) {
        const again = (await optional(() => readJson(join(root, 'results', attempt, 'report.json'))))?.content?.[0]?.verdict;
        if (verdict === 'judge_error' && again && again !== 'judge_error') verdict = again;
        rating = (await optional(() => readJson(join(root, 'results', attempt, row.checkpointId + '-validated.json')))) ?? rating;
      }
      const seed = await optional(() => readJson(join(root, 'data', 'runtime', 'study-run.json')));
      rows.push({ checkpointId: row.checkpointId as string, verdict: (verdict ?? (row.error ? 'run_error' : 'unrated')) as string,
        category: seed?.data?.reporting?.categories?.[0]?.label as string | undefined,
        reason: rating?.ratings?.checkpointVerdict?.reason as string | undefined, error: row.error as string | undefined,
        outputTokens: row.firstTurnUsage?.outputTokens ?? null, inputTokens: row.firstTurnUsage?.inputTokens ?? null,
        judgeAttempts: attempts.length, commands: commands.length, historyCommands: commands.filter(command => /\/history\b/.test(command)).length });
    }
    const build = await lines(join(directory, name, 'memory-build-usage.jsonl'));
    runs.push({ run: name, strategy: summary.strategy as string, rows, buildCalls: build.length,
      buildOutputTokens: build.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0), buildInputTokens: build.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0) });
  }
  for (const reference of references) {
    const commands = await commandsIn(join(directory, reference, 'data', 'runtime', 'handoffs'));
    audit.commands += commands.length;
    for (const command of commands) if (outOfBounds(command)) audit.flagged.push({ run: reference, command: command.slice(0, 200) });
  }
  const checkpoints = [...new Set(runs.flatMap(run => run.rows.map(row => row.checkpointId)))].sort();
  const strategies = STRATEGY_ORDER.filter(strategy => runs.some(run => run.strategy === strategy)).map(strategy => {
    const mine = runs.filter(run => run.strategy === strategy), rows = mine.flatMap(run => run.rows);
    const rated = (selected: typeof rows) => selected.filter(row => row.verdict === 'pass' || row.verdict === 'fail');
    const numbers = (field: 'outputTokens' | 'inputTokens' | 'historyCommands' | 'commands') => rows.map(row => row[field]).filter((value): value is number => typeof value === 'number');
    return { strategy, runs: mine.length,
      byCheckpoint: Object.fromEntries(checkpoints.map(id => { const here = rows.filter(row => row.checkpointId === id); return [id, { passed: here.filter(row => row.verdict === 'pass').length, rated: rated(here).length, attempts: here.length }]; })),
      // One pass rate per run, then the mean across runs, so each repetition counts once.
      passRatePerRun: mine.map(run => { const scored = rated(run.rows); return scored.length ? scored.filter(row => row.verdict === 'pass').length / scored.length : null; }),
      passed: rows.filter(row => row.verdict === 'pass').length, rated: rated(rows).length, notRated: rows.length - rated(rows).length,
      meanOutputTokensPerTurn: mean(numbers('outputTokens')), meanInputTokensPerTurn: mean(numbers('inputTokens')),
      meanHistoryCommandsPerTurn: mean(numbers('historyCommands')), meanCommandsPerTurn: mean(numbers('commands')),
      meanBuildOutputTokensPerRun: mean(mine.map(run => run.buildOutputTokens)), meanBuildCallsPerRun: mean(mine.map(run => run.buildCalls)) };
  });
  const failures = runs.flatMap(run => run.rows.filter(row => row.verdict !== 'pass').map(row => ({ checkpointId: row.checkpointId, strategy: run.strategy, run: run.run, verdict: row.verdict, reason: row.reason ?? row.error ?? 'no reason recorded' })))
    .sort((a, b) => a.checkpointId.localeCompare(b.checkpointId) || STRATEGY_ORDER.indexOf(a.strategy) - STRATEGY_ORDER.indexOf(b.strategy));
  const categories = Object.fromEntries(checkpoints.map(id => [id, runs.flatMap(run => run.rows).find(row => row.checkpointId === id)?.category ?? '']));
  const rejudged = runs.flatMap(run => run.rows.filter(row => row.judgeAttempts > 1).map(row => ({ run: run.run, checkpointId: row.checkpointId, attempts: row.judgeAttempts, verdict: row.verdict })));
  return { caseId: basename(directory), protocol, otherProtocols, references: [...references], checkpoints, categories, strategies, failures, audit, rejudged, runs: runs.map(run => ({ run: run.run, strategy: run.strategy })) };
}
type CaseComparison = Awaited<ReturnType<typeof caseComparison>>;

function caseMarkdown(report: CaseComparison) {
  const head = (cells: string[]) => `| ${cells.join(' | ')} |\n|${cells.map(() => ' --- ').join('|')}|`;
  const names = report.strategies.map(entry => STRATEGY_SHORT[entry.strategy] ?? entry.strategy);
  const out = [`## ${report.caseId}`, '',
    `Shared history from \`${report.references.join(', ')}\`. Runs per strategy: ${report.strategies.map((entry, index) => names[index] + ' ' + entry.runs).join(', ')}.`, '',
    '**First result at each checkpoint** (passes out of rated runs)', '', head(['Checkpoint', 'Tests', ...names]),
    ...report.checkpoints.map(id => `| ${id} | ${report.categories[id]} | ${report.strategies.map(entry => { const cell = entry.byCheckpoint[id]!; return cell.passed + '/' + cell.rated + (cell.attempts > cell.rated ? ` (+${cell.attempts - cell.rated} unrated)` : ''); }).join(' | ')} |`),
    `| **All** | | ${report.strategies.map(entry => `**${entry.passed}/${entry.rated}**`).join(' | ')} |`,
    `| Mean pass rate across runs | | ${report.strategies.map(entry => { const rates = entry.passRatePerRun.filter((rate): rate is number => rate !== null); return rates.length ? show(mean(rates)! * 100) + '%' : 'n/a'; }).join(' | ')} |`, '',
    '**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory', '', head(['', ...names]),
    `| Output tokens | ${report.strategies.map(entry => show(entry.meanOutputTokensPerTurn)).join(' | ')} |`,
    `| Input tokens | ${report.strategies.map(entry => show(entry.meanInputTokensPerTurn)).join(' | ')} |`,
    `| Commands that query history | ${report.strategies.map(entry => show(entry.meanHistoryCommandsPerTurn, 1)).join(' | ')} |`,
    `| Memory upkeep over the shared history, output tokens per run | ${report.strategies.map(entry => show(entry.meanBuildOutputTokensPerRun)).join(' | ')} |`, ''];
  if (report.failures.length) {
    out.push('**Results that did not pass**', '');
    for (const failure of report.failures) out.push(`- ${failure.checkpointId}, ${STRATEGY_SHORT[failure.strategy] ?? failure.strategy} (\`${failure.run}\`, ${failure.verdict}). ${failure.reason}`);
    out.push('');
  }
  if (report.rejudged.length) out.push(`**Judged more than once** because the judge's own output failed validation. ${report.rejudged.map(entry => `${entry.checkpointId} in \`${entry.run}\` (${entry.attempts} attempts, final ${entry.verdict})`).join('; ')}.`, '');
  out.push(`**Command audit.** ${report.audit.commands} actor commands checked, ${report.audit.flagged.length} outside the task directory and the simulated site.`, ...report.audit.flagged.slice(0, 20).map(entry => `- \`${entry.run}\` ran \`${entry.command.replaceAll('`', "'")}\``), '');
  return out.join('\n');
}

/** One section per case, plus a table across cases when there is more than one. */
export async function comparisonReport(runsDirectory: string, only?: string, protocol = 2) {
  const directory = resolve(runsDirectory);
  const cases: CaseComparison[] = [];
  for (const name of (await readdir(directory, { withFileTypes: true })).filter(entry => entry.isDirectory() && !entry.name.startsWith('_') && (!only || entry.name === only)).map(entry => entry.name).sort()) {
    const report = await caseComparison(join(directory, name), protocol);
    if (report.strategies.length) cases.push(report);
  }
  if (!cases.length) throw new Error('no_finished_checkpoint_comparison_found');
  const strategies = STRATEGY_ORDER.filter(strategy => cases.some(report => report.strategies.some(entry => entry.strategy === strategy)));
  const overall = strategies.map(strategy => {
    const entries = cases.flatMap(report => report.strategies.filter(entry => entry.strategy === strategy));
    return { strategy, passed: entries.reduce((sum, entry) => sum + entry.passed, 0), rated: entries.reduce((sum, entry) => sum + entry.rated, 0),
      meanOutputTokensPerTurn: mean(entries.flatMap(entry => entry.meanOutputTokensPerTurn === null ? [] : [entry.meanOutputTokensPerTurn])),
      meanInputTokensPerTurn: mean(entries.flatMap(entry => entry.meanInputTokensPerTurn === null ? [] : [entry.meanInputTokensPerTurn])),
      meanBuildOutputTokensPerRun: mean(entries.flatMap(entry => entry.meanBuildOutputTokensPerRun === null ? [] : [entry.meanBuildOutputTokensPerRun])) };
  });
  const names = strategies.map(strategy => STRATEGY_SHORT[strategy] ?? strategy);
  const set = protocol === 1 ? 'Protocol 1: original actor brief; the judge saw earlier user turns only.'
    : 'Protocol 2: the actor brief names the history lookup and requires naming the source of reused information; the judge also sees earlier assistant replies.';
  const excluded = cases.reduce((sum, report) => sum + report.otherProtocols, 0);
  const markdown = ['# Memory strategy comparison at checkpoints', '', set + (excluded ? ` ${excluded} runs made under another protocol are not included.` : ''), '',
    'Each strategy receives the same recorded earlier sessions and answers only the first message of each checkpoint session. A pass is the judge\'s label for that first result.', '',
    ...(cases.length > 1 ? ['## Across cases', '', `| | ${names.join(' | ')} |`, `|${[' --- ', ...names.map(() => ' --- ')].join('|')}|`,
      ...cases.map(report => `| ${report.caseId} | ${strategies.map(strategy => { const entry = report.strategies.find(value => value.strategy === strategy); return entry ? entry.passed + '/' + entry.rated : 'not run'; }).join(' | ')} |`),
      `| **All cases** | ${overall.map(entry => `**${entry.passed}/${entry.rated}** (${entry.rated ? show(entry.passed / entry.rated * 100) : 'n/a'}%)`).join(' | ')} |`,
      `| Output tokens per checkpoint turn | ${overall.map(entry => show(entry.meanOutputTokensPerTurn)).join(' | ')} |`,
      `| Input tokens per checkpoint turn | ${overall.map(entry => show(entry.meanInputTokensPerTurn)).join(' | ')} |`,
      `| Memory upkeep, output tokens per run | ${overall.map(entry => show(entry.meanBuildOutputTokensPerRun)).join(' | ')} |`, ''] : []),
    ...cases.map(caseMarkdown),
    '## How to read this', '',
    '- Passes are judge labels on content. Environment validity has not been reviewed, so these are not yet formal pass rates.',
    '- Token counts are the `input_tokens` and `output_tokens` that `codex exec` reports for the checkpoint turn, with the setup turn subtracted. Most input tokens are cache hits.',
    '- Upkeep is the model output spent turning the shared history into each strategy\'s memory (session reviews or summaries). It is paid once per history, not per checkpoint.',
    '- The actor works the simulated site through its JSON routes, not a browser, and follow-up continuity is not reviewed by a person.',
    '- The shared history was recorded under the original actor brief in every protocol.', ''].join('\n');
  const path = join(directory, only ? only : '.', protocol === 2 ? 'comparison-report.md' : `comparison-report-protocol-${protocol}.md`);
  await atomicWrite(path, markdown);
  return { path, markdown, cases, overall };
}
