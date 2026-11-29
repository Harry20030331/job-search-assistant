# Memory strategy comparison

How to run the four memory strategies against the benchmark cases and tabulate the results. This extends the evaluator described in [the evaluation handoff](erica-evaluation-handoff.md); where that document says the baselines and an unattended dispatcher are not implemented, this one supersedes it.

## What was added

| Piece | File | Purpose |
| --- | --- | --- |
| Three baselines | `src/memoryStudy/baselineProviders.ts` | `core-interaction`, `session-summary-core`, `raw-trace`. None edits the preference documents. |
| Unattended actor | `src/memoryStudy/codexDispatcher.ts` | Runs each session as a `codex exec` thread instead of the hand-carried file bridge. Records token usage and tool calls per turn. |
| Checkpoint comparison | `src/memoryStudy/checkpointRuns.ts` | Rebuilds each strategy's memory from one recorded trace and runs only the first message of each checkpoint session. |
| Report | `src/memoryStudy/comparisonReport.ts` | Tabulates finished comparisons. Runs nothing. |

## Commands

```sh
# Once per machine: confirms Codex is installed, can resume a thread, reach the local site and report usage.
npm run memory:eval -- actor-check

# One full trace per case. Its recorded sessions become the history every strategy shares.
npm run memory:eval -- run --case noah --run-id core-auto-001 --strategy core-interaction --actor codex

# All four strategies, three repetitions each, at every checkpoint of that trace. Safe to start again if interrupted.
npm run memory:eval -- batch --reference evaluation/runs/noah/core-auto-001 --actor codex

# Tabulate every finished comparison under evaluation/runs.
npm run memory:eval -- report
```

A single strategy can be run with `checkpoints --reference <run> --strategy <id> --run-id <new-id> --actor codex`. `rejudge` judges again any checkpoint whose judge call errored. Results live under `evaluation/runs/`, which is not tracked by git.

The actor uses the Codex CLI login on the machine and its default model unless `--actor-model` is given. Session reviews, summaries and the judge use `--judge-model` (default in `fileBridge.ts`).

## How a comparison works

1. A reference trace is recorded once per case.
2. For each checkpoint, each strategy's memory is built from the sessions recorded before it. A strategy identical to the reference reuses that run's memory. The others replay the recorded turns through their own lifecycle, which costs one model call per earlier session for `session-summary-core` and `source-linked-preferences`.
3. The site is restored to its state when the checkpoint session opened, and the actor answers only that session's first message. No later script and no other rubric is present in the run.
4. The judge labels that first result. A judge error is retried on the same frozen result, up to three attempts in total. A pass or fail is never judged again.

Every strategy therefore sees the same earlier conversation word for word. Only its memory differs.

## Protocol 2

Results are tagged with the protocol they were produced under, and runs from different protocols are never pooled. The current protocol, agreed on 2026-11-28, has two parts.

The actor's brief carries two lines that are identical for every strategy, followed by that strategy's own description of what its history lookup holds:

> Earlier sessions with this user can be looked up through the site's history routes. conversationMemory describes what is stored there and how to query it.

> When your reply or saved work uses something from an earlier session, say that it does and name the source accurately: what the user told you, what you recommended, or what a posting said.

The judge's evidence now includes the assistant's earlier replies alongside the earlier user turns, with an instruction that accurately restating one of them is not an invented claim. Before this, an answer that recalled an earlier recommendation was rated as fabrication.

## Changes to existing evaluator files

| File | Change |
| --- | --- |
| `src/memoryStudy/evaluator.ts` | Judge packet gains `priorAssistantReplies` and one instruction paragraph. |
| `src/memoryStudy/memoryProvider.ts`, `pilot.ts`, `server.ts` | Optional `historyGuide` hook so a strategy can describe its history lookup on the site. The reference method is unaffected. |
| `src/memoryStudy/pilot.ts` | The study's review instruction is exported so replayed reviews use the same wording. |
| `src/memoryStudy/localJudge.ts`, `fileBridge.ts` | Optional per-run log of maintenance and judge token usage. |
| `src/cli/memoryEvalCli.ts` | New commands and the `--actor`, `--actor-model`, `--reference`, `--repeats` flags. |

## Pilot results

Three cases (Maya, Noah, Sam), three repetitions per strategy, protocol 2. These cases were used while the protocol was being settled, so treat them as a development set.

| | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Maya | 9/15 | 10/15 | 10/15 | 15/15 |
| Noah | 12/15 | 12/15 | 15/15 | 12/15 |
| Sam | 12/15 | 12/15 | 14/15 | 12/15 |
| All | 33/45 | 34/45 | 39/45 | 39/45 |
| Output tokens per checkpoint turn | 1,019 | 981 | 1,067 | 1,022 |
| Upkeep, output tokens per history | 0 | 1,626 | 0 | 1,663 |
| History text retrieved per turn, characters | 10,887 | 5,076 | 139,037 | 2,639 |

Dreaming and raw-trace tie overall and win on different checkpoints. Dreaming passes the preference-update checkpoints the baselines miss when they do not look up history (Maya P4: 3/3 against 0/9). Raw-trace passes the experience-reuse checkpoints in Noah and Sam (6/6 against 1/6 for dreaming) because its search also covers saved tool output, so a search on the project name returns the turn where the user described the difficulty. Dreaming holds that difficulty in its documents but scoped to the employer it was first raised for, and does not carry it to a different employer's interview.

## Limits

- The actor works the simulated site through its JSON routes, not a browser, and does not load the CareerOS skills.
- Nobody reviews whether each scripted follow-up still fits the previous reply. Checkpoint first results are frozen before any follow-up.
- The actor runs in an empty scratch directory without filesystem isolation. The report audits every actor command instead; none so far reached outside the task directory and the simulated site.
- Pass counts are judge labels on content. Environment validity has not been reviewed, so they are not yet the formal pass rates defined in the handoff.
- Three repetitions on three cases. No significance testing.
- History search is exact-phrase matching for every strategy.
