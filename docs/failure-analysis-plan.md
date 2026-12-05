# Failure analysis plan: why Dreaming trails Raw trace

2026-12-05 | Follows `evaluation/runs/comparison-report.md` (full set) and `evaluation/runs/report-shortlist.md` (shortlisted set).

## Where we are

On the full set Raw trace passes 123/150 and Dreaming 114/150. Dreaming has 36 failed results. 22 of them are on the experience-reuse checkpoints (P3), and most of those fail one criterion: the plan does not say that its emphasis comes from the candidate's own self-report. The other 14 are spread across LINA-P4 (3), OWEN-P2 (3), IRIS-P1 (2), RAVI-P2 (2) and five single failures.

The shortlist keeps 7 of the 10 cases (iris, lina and sam removed by a review that did not see results); there raw passes 84/105 and dreaming 83/105. The 95% interval of the difference includes zero on both sets, and the shortlist result depends heavily on maya. The shortlist answers "is the gap partly a rubric artifact?". It does not explain the failures that remain. This plan does that, and labels failures in all 10 cases so the analysis does not depend on the case selection.

## Question

For every result where Dreaming fails, at which stage was the needed information lost?

| Stage | Question | Evidence we already save |
| --- | --- | --- |
| S1 Stored | Was the needed fact or preference in Dreaming's memory at that checkpoint? | `runs/<case>/p2-dreaming-rN/memory-build/at-<checkpoint>/*.md`, `memory.json` |
| S2 Retrieved | Did the actor read the right document or look up the right source turn? | actor commands in `<checkpoint>/results/model-usage.jsonl`, history-lookup commands |
| S3 Applied | Did the actor act on it in the saved artifact or reply? | `output-*.json`, saved artifacts, judge reason |
| S4 Judged | Is the fail label right, and is the criterion reasonable? | `scores*/<checkpoint>-validated.json`, rubric in `cases/<case>/evaluator/checkpoints.json` |

A result is assigned to the first stage that breaks. Run the same labeling on Raw trace for the same checkpoints, so we compare where each strategy loses information, not only how often.

## Hypotheses from the current report

| # | Hypothesis | Example | Stage |
| --- | --- | --- | --- |
| H1 | Dreaming files a self-reported difficulty under the employer it came up for, so it is not carried to the next employer. | All P3 checkpoints; the report already notes this. | S1 scope or S2 |
| H2 | Dreaming reviews one session at a time, so a preference that is only stated as local in two separate sessions is never promoted to a general one. | LINA-P4: "start with a concrete user problem" (S2/T3, S4/T2) is missing from `application-answers.md` at LINA-P4. | S1 |
| H3 | Consolidation drops negative or boundary facts. | IRIS-P1: Dreaming drafts omit "no user study was run" in 2/3 runs | S1 |
| H4 | The actor trusts the preference documents and searches history less, so a fact that only lives in Core is missed. | Lower history-query counts for Dreaming in several cases | S2 |
| H5 | Some failures come from invented facts that every strategy produces equally, so they are noise for the comparison. | RAVI-P2 (invented site requirement, fails in all four strategies) | S3 / environment |
| H6 | With 3 runs per cell, part of the gap is sampling noise. | Single-run differences (ELI-P2, ZOE-P2, SAM-P5) | statistics |

## Steps

1. **Automatic S1 check.** For each checkpoint, take the `sources[].quote` key phrases, and check whether a paraphrase is present in Dreaming's `at-<checkpoint>` documents. Use an LLM grader with a fixed prompt plus a manual check of 10 items. Output: stored yes/no/partial per checkpoint and run.
2. **Automatic S2 check.** From the actor's commands, record which documents were opened and whether any history lookup returned a source turn (the report already computes this for P3; extend it to all checkpoints).
3. **Manual labeling.** Two teammates label all 36 Dreaming failures and the 27 Raw failures with the first broken stage (S1–S4) and a short note. Resolve disagreements together; report agreement before resolving.
4. **Judge audit (S4).** Spot-check 20 results (10 pass, 10 fail, both strategies) against the rubric by hand. Re-judge borderline items twice more to measure label stability.
5. **Statistics.** Report the Raw − Dreaming difference with a paired bootstrap over checkpoints (resample checkpoints, keep the 3 runs together), on the full set and the shortlist. If the interval includes 0, say so.
6. **Targeted fixes, one at a time**, chosen by what steps 1–3 show:
   - S1 scope (H1): in the Dreaming review, store self-reported difficulties as candidate-level practice needs, linked to the source turn, not under one employer.
   - S1 aggregation (H2): during review, also read earlier sessions' local requests of the same kind, and promote a request that recurs.
   - S1 boundaries (H3): require the review to keep explicit "not done / not claimed" facts.
   - S2 (H4): actor brief tells it to check Core history when the documents do not cover the current request.
7. **Re-run** only the affected checkpoints for Dreaming (3 runs each) and compare against the unchanged Raw results. Then run the full set once before reporting.

## Output

- `evaluation/runs/_failure-analysis/labels.csv`: one row per failed result: case, checkpoint, strategy, run, stage, note.
- A stage-by-strategy table and the bootstrap interval, added to the report.
- One paragraph per confirmed hypothesis, with one example each.

## Guardrails

- The shortlist rule was fixed before looking at scores. We do not add or remove cases after seeing which strategy they favor; any change to the rule is reported with the score on both versions.
- Fixes to Dreaming are tested on the checkpoints where the problem was found, then confirmed on the full set, so we do not tune to a few items.
