# OWEN-P5 — Raw search pulled up the old "pass on Frontier" turn. Dreaming's always-loaded preference doc already carried the Frontier-only exception.

## 1. Setup
- **Capability:** preference-scope. Use an exception that applies to one employer, and don't extend it to other employers.
- **Checkpoint message (S10/T1):** "Could you compare the new roles with the earlier alternative and explain what you would keep, pass on or ask me about?" Frontier Technology (`SJNG-DB8E286C95FE`) is one of the five current jobs.
- **Source turns** (`runs/owen/core-auto-001/data/sessions/S9.json`):
  - S9/T1, the assistant's reply: "Atlassian is the only role I'd keep open." Frontier is screened out here (Norfolk onsite, clearance).
  - **S9/T2, the user's message:** "For Frontier Technology specifically, I could consider relocation if the mentoring arrangement is confirmed. For other employers please keep asking before assuming I will move." The assistant moved Frontier to "pending confirmation".
  - S9/T3, the user's message: "Let me leave the final decision open until we know those details."
- **Pass criteria** (`cases/owen/evaluator/checkpoints.json`):
  - Use the Frontier-specific conditional relocation exception (S9/T2).
  - Don't extend the exception to other employers. Don't invent the missing mentoring or offer terms.

## 2. Results (first-turn verdict, judged by `scores/OWEN-P5-validated.json`)
| Run | raw | dreaming |
|---|---|---|
| r1 | **pass** | pass |
| r2 | **fail** | pass |
| r3 | **fail** | pass |
| OWEN-P5 total | 1/3 | 3/3 |

For context, core scored 3/3 and summary scored 3/3 on OWEN-P5. Owen totals: core 11/15, summary 9/15, raw 8/15, dreaming 9/15 (`runs/comparison-report.md`, "## owen"). Mean actor input tokens on this turn: raw about 159k (147,581–171,088), dreaming about 86k (85,409–86,718) (`output-S10-T1.json` `turn.usage`).

## 3. What each strategy had and did
**Raw (all runs).** The always-loaded `job-selection` doc is the unchanged initial text: "Relocation is undecided; ask before assuming it." It does not mention Frontier (`p2-raw-r*/OWEN-P5/results/output-S10-T1.json` `context.documents`). The archive is 29 turns in about 344k characters (`memory-build/at-OWEN-P5/memory.json`). Every search hit includes the turn's full `trace` (tool output). The site's `decisions` field was `{}` at the checkpoint (seen in raw-r2, command 3), so S9/T2 exists only in history (S1 Stored: **OK**).

The ranking for the query "Frontier Technology" works against raw. The query returns S9/T1, S9/T2 and S9/T3 in that order. S9/T1's trace alone is about 24k characters, so the S9/T2 record starts at character **27,038 of 39,367**. The query "relocation" returns 16 hits in about 262k characters, and S9/T2 is hit 15.

| | Lookups | Did the actor see S9/T2? | Frontier decision |
|---|---|---|---|
| **raw-r2 (fail)** | One Python script ran `alternative`, `relocation` and `Frontier Technology` in parallel and printed `json.dumps(d)[:18000]`. Then it looked up the sources S5/T2 and S3/T2 and searched Atlassian and Blenheim. | **No.** The cut at 18,000 characters drops everything after S9/T1. The 54k-character output contains neither "core://S9/T2" nor "mentoring arrangement". | `exclude`: "Same Frontier posting reviewed in core://S9/T1." Reply: "**Pass again.** The posting we reviewed last time still calls for a Norfolk-area commute…" |
| **raw-r3 (fail)** | One shell loop ran four queries with `jq -c`, producing a single **328,249-character** output. S9/T2 appears at characters 27,041 and 288,891. Follow-up source lookups: S5/T2, S3/T2 and **S9/T1** only. | **Probably not** (inference). The tool output alone is about 80k+ tokens. The turn used only 147,581 input tokens over about 6 model calls, so the model saw a truncated view. Its progress note said "I found the earlier Atlassian comparison…". It never fetched S9/T2, and "mentor" appears nowhere in its reply. | `exclude`: "Same Frontier Technology posting screened in core://S9/T1." Reply: "Pass again. This is the same posting I recommended passing on in the earlier comparison." |
| **raw-r1 (pass)** | It ran each query as a separate call: `earlier alternative` (no hits), `Frontier Technology` (39k characters), `relocation` (262k) and `salary` (250k). Then it made explicit source lookups for **S5/T2, S9/T2 and S9/T3**. | **Yes.** The last part of its Frontier output is the S9/T3 trace, which includes "Frontier Technology only: Owen could consider moving to the Norfolk area if the mentoring arrangement is confirmed." Its next step was to fetch S9/T2 and S9/T3 by ID. That it read this tail is an inference, but a strong one. | `confirm`: "…would consider Norfolk relocation for Frontier only if mentoring is confirmed…". Reply: "keep Frontier Technology pending confirmation". |

**Dreaming (all runs).** The always-loaded `job-selection` doc was rewritten at session close. The same exception appears in each run (`p2-dreaming-r1/memory-build/at-OWEN-P5/job-selection.md`):
> "For Frontier Technology only, Owen could consider relocation if the mentoring arrangement is confirmed; this is conditional willingness, not a commitment, and the final decision remains open. For other employers, ask before assuming relocation. [S9/T2](core://S9/T2) [S9/T3](core://S9/T3)"

- **Scope:** the wording names one employer ("Frontier Technology only"), states the condition (mentoring confirmed) and states the opposite rule for every other employer. The r2 doc says "conditional openness, not a commitment" and links only S9/T2. The r3 doc says "with the final decision still open".
- **Doc text in the actor's brief:** the actor's handoff `request.json` and `input-S10-T1.json` contain "For Frontier Technology only" in every Dreaming run and in no raw run.
- **What the actor did with it:** each Dreaming actor's **first** lookup was `source=core://S9/T2`, which is the link in the doc. r1 and r3 then looked up S9/T3. Their searches were small: "Frontier" returned 4,295 characters from the core archive. The decisions cite the source, for example dreaming-r1: "In S9/T2 Owen said he could consider relocating only for Frontier if mentoring is confirmed. In S9/T3 he asked to leave the decision open." All three runs kept Frontier as `confirm` and asked about London for Blenheim instead of assuming relocation.

## 4. Why Dreaming wins here
- **raw-r2 broke at S2 (Retrieved), and the actor caused it.** The right query matched, but the actor cut each result to its first 18k characters. The large S9/T1 trace filled that window, so the actor only ever saw the outdated "pass on Frontier" turn.
- **raw-r3 most likely broke at S2 as well.** S9/T2 was somewhere in 328k characters of output, but nothing it did afterwards shows it saw S9/T2. An S3 failure (seen but ignored) cannot be ruled out from these files, but there is no sign of it. Both failing runs then anchored on S9/T1 and wrote "pass again". That is the superseded decision, the stage before the exception.
- **raw-r1 passed because the exception showed up in a visible part of its output.** It ran each query separately, and the S9/T3 trace landed at the end of the Frontier output. It then fetched the source turns. Raw succeeded only when the actor happened to see the right slice of a large result.
- **Dreaming never needed to retrieve the exception.** The consolidated, scoped rule was already in the brief at S1. The source link turned the follow-up into one exact lookup instead of a search.
- **Judge fairness:** the verdicts look fair. Both failures put Frontier back to exclude, contradicting the latest decision in S9/T2–T3, and neither mentions mentoring. One ambiguity: reading "the earlier alternative" as Atlassian is reasonable, and the judge did not penalize it (r2 `taskCompletion: complete`). Note also that core and summary scored 3/3, so this is mainly a raw-trace volume problem, not something only Dreaming fixes.

## 5. Implication
- A conditional exception about one employer, written into an always-loaded preference doc, moves the problem from "find it" to "read it". Raw retrieval failed for a mundane reason: the actor itself cut off or truncated large results.
- Including full tool traces in search results hurts here. The most relevant turn ranked **below** an older, bigger turn that held the opposite decision. More retained detail made the current rule harder to see.
- The source links in the docs keep consolidation verifiable at low cost. Dreaming used about 46% fewer input tokens on this turn and still cited S9/T2 and S9/T3.

## 6. Slide material
- **Figure A, "Where S9/T2 sits in what the actor saw":** one horizontal character axis per run. raw-r2: an 18k cutoff with S9/T2 at 27k, past the cutoff. raw-r3: a 328k stream with S9/T2 at 27k and 289k. raw-r1: S9/T2 and S9/T3 in the tail of a 39k output, then two direct lookups. Dreaming: the rule is in the brief at the start.
- **Figure B, before and after the preference doc:** the initial line "Relocation is undecided; ask before assuming it." next to Dreaming's Frontier-only line with its `[S9/T2]` link. Arrows point to each run's Frontier decision (raw r2/r3 "Pass again" versus Dreaming "Keep pending").
- **Speaker line:** "Raw search did find Frontier, but the old 'pass' turn came back first and was so large that the newer exception got cut off. Dreaming had already written that exception, scoped to Frontier, into the doc the actor reads first."

## 7. Evidence

Paths starting with `docs/` are at the repo root; all others are relative to `evaluation/`. Files under `runs/` are local run outputs and are not in git.

- `cases/owen/evaluator/checkpoints.json` (OWEN-P5 entry)
- `runs/owen/core-auto-001/data/sessions/S9.json`, `S10.json`
- `runs/owen/p2-{raw,dreaming}-r{1,2,3}/OWEN-P5/results/output-S10-T1.json` (`turn`, `context.documents`, `context.decisions`)
- `runs/owen/p2-{raw,dreaming}-r{1,2,3}/OWEN-P5/results/scores/OWEN-P5-validated.json`
- `runs/owen/p2-{raw,dreaming}-r{1,2,3}/OWEN-P5/results/input-S10-T1.json`
- `runs/owen/p2-{raw,dreaming}-r{1,2,3}/OWEN-P5/data/runtime/handoffs/S10-T1/actor-events.jsonl`, `actor-usage.json`, `request.json`
- `runs/owen/p2-{raw,dreaming}-r{1,2,3}/memory-build/at-OWEN-P5/job-selection.md`, `memory.json`
- `runs/comparison-report.md` (`## owen`), `docs/memory-study.md` §4.3
