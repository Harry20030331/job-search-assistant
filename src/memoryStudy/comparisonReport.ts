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

async function executedIn(handoffs: string) {
  const executed: { command: string; output: string }[] = [];
  for (const turn of (await optional(() => readdir(handoffs))) ?? []) {
    for (const item of await lines(join(handoffs, turn, 'actor-trace.jsonl'))) if (item?.type === 'command_execution') executed.push({ command: String(item.command ?? ''), output: String(item.aggregated_output ?? '') });
  }
  return executed;
}
const commandsIn = async (handoffs: string) => (await executedIn(handoffs)).map(entry => entry.command);
// Checkpoints that ask the actor to carry something the user reported about themselves into a later task.
const EXPERIENCE_REUSE = new Set(['experience-reuse', 'cross-task-experience']);
/** Search phrases the actor used, read from its curl commands. Approximate: it covers the usual query= and for-loop forms. */
function historyQueries(commands: string[]) {
  const text = commands.join(' '), found: string[] = [];
  for (const match of text.matchAll(/query=([^'"\\ &]+)/g)) { try { found.push(decodeURIComponent(match[1]!.replace(/\+/g, ' '))); } catch { found.push(match[1]!); } }
  for (const list of text.matchAll(/for \w+ in ([^;]+);/g)) for (const word of list[1]!.matchAll(/'([^']+)'|"([^"]+)"|(\S+)/g)) found.push(word[1] ?? word[2] ?? word[3]!);
  return found.map(value => value.toLowerCase()).filter(value => value.length > 2 && !value.startsWith('$'));
}

type Row = { checkpointId: string; verdict: string; category?: string; reason?: string; error?: string;
  outputTokens: number | null; inputTokens: number | null; commands: number; historyCommands: number; judgeAttempts: number;
  capability?: string; sourceRetrieved: boolean; retrievedOutsideDialogue: boolean; historyCharacters: number };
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
      const executed = await executedIn(join(root, 'data', 'runtime', 'handoffs')), commands = executed.map(entry => entry.command);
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
      // Did a history lookup return the turn the rubric names as the source of the needed information?
      const rubric = seed?.data?.rubrics?.[0], history = executed.filter(entry => /\/history\b/.test(entry.command));
      const returned = history.map(entry => entry.output).join('\n');
      const sources: string[] = (rubric?.sources ?? []).map((source: any) => String(source.source));
      const retrieved = sources.filter(source => new RegExp('"source":\\s*"' + source.replace(/[/.]/g, '\\$&') + '"').test(returned));
      // ... and if so, was it found by a phrase that occurs in that turn's own dialogue, or only in what was saved with it?
      const historyCommands = history.map(entry => entry.command), queries = historyQueries(historyCommands);
      const dialogue = retrieved.map(source => { const [sessionId, turnId] = source.slice(7).split('/'); const turn = seed?.sessions?.[sessionId!]?.turns?.find((entry: any) => entry.id === turnId); return turn ? (turn.user + '\n' + turn.assistant).toLowerCase() : ''; }).join('\n');
      const retrievedOutsideDialogue = retrieved.length > 0 && queries.length > 0 && !queries.some(query => dialogue.includes(query));
      rows.push({ capability: rubric?.capability as string | undefined, sourceRetrieved: retrieved.length > 0, retrievedOutsideDialogue,
        historyCharacters: returned.length, checkpointId: row.checkpointId as string, verdict: (verdict ?? (row.error ? 'run_error' : 'unrated')) as string,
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
  const rows = runs.flatMap(run => run.rows.map(row => ({ ...row, strategy: run.strategy })));
  const rejudged = runs.flatMap(run => run.rows.filter(row => row.judgeAttempts > 1).map(row => ({ run: run.run, checkpointId: row.checkpointId, attempts: row.judgeAttempts, verdict: row.verdict })));
  return { caseId: basename(directory), protocol, otherProtocols, references: [...references], checkpoints, categories, strategies, failures, audit, rejudged, rows, runs: runs.map(run => ({ run: run.run, strategy: run.strategy })) };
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

/** Written only when raw-trace has the most passes. Every number in it is counted from the runs. */
function whyRawLeads(cases: CaseComparison[], strategies: string[], names: string[], overall: { strategy: string; passed: number; rated: number }[]) {
  const raw = overall.find(entry => entry.strategy === 'raw-trace');
  if (!raw || cases.length < 2 || overall.some(entry => entry.passed > raw.passed)) return [];
  const rows = cases.flatMap(report => report.rows).filter(row => row.verdict === 'pass' || row.verdict === 'fail');
  const of = (strategy: string, reuse: boolean) => rows.filter(row => row.strategy === strategy && EXPERIENCE_REUSE.has(row.capability ?? '') === reuse);
  const passed = (selected: typeof rows) => selected.filter(row => row.verdict === 'pass').length;
  const cell = (selected: typeof rows) => `${passed(selected)}/${selected.length}`;
  const reuse = (strategy: string) => of(strategy, true), found = (strategy: string) => reuse(strategy).filter(row => row.sourceRetrieved);
  const all = rows.filter(row => EXPERIENCE_REUSE.has(row.capability ?? ''));
  const rawFound = found('raw-trace'), outside = rawFound.filter(row => row.retrievedOutsideDialogue).length;
  const characters = (strategy: string) => show(mean(cases.flatMap(report => report.rows).filter(row => row.strategy === strategy).map(row => row.historyCharacters)));
  const line = (label: string, value: (strategy: string) => string) => `| ${label} | ${strategies.map(value).join(' | ')} |`;
  return ['## Why raw-trace scores highest', '',
    '**Its whole lead comes from one kind of checkpoint.** Experience-reuse checkpoints ask for interview practice in a session where the user does not repeat a difficulty they reported about themselves several sessions earlier. On every other checkpoint the four strategies are level.', '',
    `| | ${names.join(' | ')} |`, `|${[' --- ', ...names.map(() => ' --- ')].join('|')}|`,
    line('Experience-reuse checkpoints', strategy => cell(reuse(strategy))),
    line('All other checkpoints', strategy => cell(of(strategy, false))), '',
    `**On those checkpoints, passing depends on one retrieval.** Across all strategies, ${cell(all.filter(row => row.sourceRetrieved))} results passed when a history lookup returned the turn in which the user reported the difficulty, and ${cell(all.filter(row => !row.sourceRetrieved))} when it did not.`, '',
    `| Experience-reuse checkpoints | ${names.join(' | ')} |`, `|${[' --- ', ...names.map(() => ' --- ')].join('|')}|`,
    line('Looked up history at all', strategy => `${reuse(strategy).filter(row => row.historyCommands > 0).length}/${reuse(strategy).length}`),
    line('Lookup returned the source turn', strategy => `${found(strategy).length}/${reuse(strategy).length}`),
    line('Passed when it did', strategy => cell(found(strategy))), '',
    `**Raw-trace returns that turn more often because its search covers more text.** Every strategy uses the same exact-phrase search. The actor usually searches for the project name, and the user's remark about the difficulty does not contain it, so a search over dialogue alone misses that turn. Raw-trace also searches the site actions and tool output saved with each turn, and the practice material saved in that turn does name the project. Of the ${rawFound.length} times raw-trace returned the source turn here, about ${outside} were in runs where none of the actor's search phrases occurs in that turn's dialogue, so the match came from the saved material (estimated from the search commands). The other ${rawFound.length - outside} used a phrase from the dialogue itself, which is about how often core-interaction found the turn (${found('core-interaction').length}). What the actor then reused was the user's own sentence, which every strategy stores.`, '',
    `**The cost is retrieval volume.** Mean history text returned per checkpoint turn, in characters: ${strategies.map((strategy, index) => names[index] + ' ' + characters(strategy)).join(', ')}.`, '',
    '**What this does and does not show.** It shows that wider search coverage finds a turn that a search on its wording misses. It does not show that tool output holds knowledge the dialogue lacks. A search that matched on meaning, or a consolidated note not tied to the first employer, could reach the same turn at far lower volume. Dreaming stores the difficulty in its documents but files it under the employer it was first raised for, and the actor did not carry it to a different employer.', ''];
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
    ...whyRawLeads(cases, strategies, names, overall),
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
