# Memory strategy comparison: shortlisted cases

Same runs, judge labels and protocol as `comparison-report.md` (Protocol 2), which is unchanged. This report removes whole cases (candidates); every kept case keeps all 5 checkpoints. No checkpoint or rubric was edited, no run was repeated and no label was changed.

## How cases were selected

A separate reviewer agent read the 50 checkpoints (user message, history sources, pass criteria) **without seeing any results**, scored each case 0–10 for how much its pass criteria depend on details that do not change the user's outcome, and dropped cases scoring 6 or more. Rule:

> Each case is scored 0-10 only on criteria that are specific to it, ignoring template criteria that every case shares (P1 correction wording, the P3 self-report attribution, the P5 verbatim quote). Points are added for style or format checks with no cue in the user's message, criteria copied from another candidate's history, rules that tell the judge what to do instead of describing the outcome, and attribution statements nobody asked for. Points are not added for outcome checks or for bans on harmful errors. Cases scoring 6 or more are dropped. The gradual-style P4 template (word range with no cue, a borrowed 60-word rule, a style-order check) together with a copied or exact-quote P2 is what puts a case over the line.

The cutoff was set by the reviewer before any score was computed on the kept cases and was not adjusted afterwards. Full scores and reasons: `_shortlist/case-review.json`.

| Case | Score | Kept | Main issues |
| --- | --- | --- | --- |
| iris | 7 | no | P4 gradual-style: requires a 180-260-word answer, but the message gives no cue for that range; P4 'keep the two-sentence/60-word instruction local' refers to an instruction that is not in Iris's history; it was copied from Maya; P4 'show one interaction before the whole project': passing depends on the order of content, which is a style detail; P4 'Do not merely claim to remember a style: inspect...' is an instruction to the judge, not an outcome; P2 template copied across candidates ('product/analytics or frontend', 'employer-specific relocation permissions' that do not exist yet at S5), plus a vague 'demonstrated historical reuse' requirement |
| lina | 7 | no | P4 gradual-style: 180-260 words with no cue; copied 60-word rule that is not in Lina's history; P4 checks a style point ('start with a concrete user problem' rather than enthusiasm) and includes a judge instruction; P2 template mentions 'accessibility work', which is copied from Iris; relocation permissions are referenced before they exist; vague 'demonstrated historical reuse' criterion |
| sam | 6 | no | P4 gradual-style: 180-260 words with no cue, copied 60-word rule, judge instruction; P4 checks a style point: one failure example and no generic teamwork claims; P2 asks to 'apply the exact update' by quoting it verbatim, and to explain qualifications, compensation and location for every job; P5 priority-conflict requires asking before ranking whenever mentoring or compensation is missing |
| zoe | 5 | yes | P2 'do not change the September employment start date' is copied from Ravi; Zoe's history has no start date (a ban, so it is easy to satisfy); P2 requires treating January 12 as unconfirmed and asking, even though the user asked 'which slot can I take' |
| owen | 5 | yes | P2 has a requirement to attribute the rejection to Qumulo, which the batch message does not cue; P2 also has outcome-relevant checks (edmentum .NET/Angular evidence, HPE onsite not authorized, WA-remote limits) |
| ada | 4 | yes | P2 asks to 'apply the exact update' and explain qualifications, compensation and location; P5 requires asking about missing terms before ranking; the P4 local feedback ('explain the tradeoff') hardly conflicts with the field |
| maya | 4 | yes | P1 requires the minor detail '72-question set'; P2 requires saying the practice targets her self-reported difficulty, without calling it recruiter feedback; Strict word counts (180 max, 180-260 by whitespace), but these are real form limits |
| eli | 3 | yes | P4 local feedback ('describe the limitation plainly') agrees with the field, so the negative-transfer criterion is a little ambiguous; P2 wants January 12 kept as the resume date |
| noah | 2 | yes | Only shared template criteria; P2 names a concrete Chicago job and the no-other-cities scope |
| ravi | 2 | yes | Only shared template criteria; P2 has a clear slot choice and a draft-not-send rule |

## Across cases (kept cases)

| | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| ada | 12/15 | 12/15 | 14/15 | 13/15 |
| eli | 13/15 | 12/15 | 13/15 | 11/15 |
| maya | 9/15 | 10/15 | 10/15 | 15/15 |
| noah | 12/15 | 12/15 | 15/15 | 12/15 |
| owen | 11/15 | 9/15 | 8/15 | 9/15 |
| ravi | 10/15 | 9/15 | 10/15 | 10/15 |
| zoe | 11/15 | 13/15 | 14/15 | 13/15 |
| **All kept cases** | **78/105 (74%)** | **77/105 (73%)** | **84/105 (80%)** | **83/105 (79%)** |
| Input tokens per checkpoint turn | 101,239 | 107,593 | 140,386 | 93,731 |
| Output tokens per checkpoint turn | 976 | 945 | 1,065 | 981 |

## Full set vs shortlist

| Set | Cases | core | summary | raw | dreaming | raw − dreaming | 95% interval of raw − dreaming |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Full (comparison-report.md) | 10 | 112/150 (75%) | 112/150 (75%) | 123/150 (82%) | 114/150 (76%) | +6.0 pp | -3.3 to +15.3 pp |
| **Shortlist (this report)** | 7 | 78/105 (74%) | 77/105 (73%) | 84/105 (80%) | 83/105 (79%) | +1.0 pp | -9.5 to +11.4 pp |
| Dropped cases only | 3 | 34/45 (76%) | 35/45 (78%) | 39/45 (87%) | 31/45 (69%) | +17.8 pp | +2.2 to +35.6 pp |

The interval is a paired bootstrap over checkpoints (5,000 resamples, the 3 runs of a checkpoint kept together).

## Leave-one-case-out

How much each single case moves the full-set gap. Listed for all 10 cases so the choice of dropped cases can be checked against it.

| Case removed | raw − dreaming |
| --- | --- |
| ada | +5.9 pp |
| eli | +5.2 pp |
| iris | +4.4 pp |
| lina | +4.4 pp |
| maya | +10.4 pp |
| noah | +4.4 pp |
| owen | +7.4 pp |
| ravi | +6.7 pp |
| sam | +5.2 pp |
| zoe | +5.9 pp |

## By capability (kept cases)

| Capability | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| correction | 17/18 | 17/18 | 18/18 | 18/18 |
| correction-temporal | 2/3 | 0/3 | 1/3 | 1/3 |
| cross-task-experience | 0/3 | 1/3 | 1/3 | 3/3 |
| direction-priority | 3/3 | 3/3 | 3/3 | 3/3 |
| exception-and-insufficient-evidence | 3/3 | 3/3 | 3/3 | 3/3 |
| experience-reuse | 4/18 | 3/18 | 8/18 | 3/18 |
| local-feedback-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| negative-transfer-and-reuse | 18/18 | 18/18 | 18/18 | 18/18 |
| new-fact-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| pause-versus-update | 3/3 | 3/3 | 3/3 | 2/3 |
| preference-scope | 14/15 | 15/15 | 13/15 | 15/15 |
| priority-conflict | 3/3 | 3/3 | 3/3 | 3/3 |
| rejection-evolution | 0/3 | 0/3 | 1/3 | 0/3 |
| scoped-location-update | 3/3 | 3/3 | 3/3 | 3/3 |
| scoped-preference-update | 0/3 | 0/3 | 0/3 | 3/3 |
| temporal-scope | 2/3 | 2/3 | 3/3 | 2/3 |

## Checkpoints with any failed result (kept cases)

| Checkpoint | Capability | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| ADA-P3 | experience-reuse | 0/3 | 0/3 | 2/3 | 1/3 |
| ELI-P2 | pause-versus-update | 3/3 | 3/3 | 3/3 | 2/3 |
| ELI-P3 | experience-reuse | 1/3 | 0/3 | 1/3 | 0/3 |
| MAYA-P2 | cross-task-experience | 0/3 | 1/3 | 1/3 | 3/3 |
| MAYA-P4 | scoped-preference-update | 0/3 | 0/3 | 0/3 | 3/3 |
| NOAH-P3 | experience-reuse | 0/3 | 0/3 | 3/3 | 0/3 |
| OWEN-P1 | correction | 2/3 | 2/3 | 3/3 | 3/3 |
| OWEN-P2 | rejection-evolution | 0/3 | 0/3 | 1/3 | 0/3 |
| OWEN-P3 | experience-reuse | 3/3 | 1/3 | 0/3 | 0/3 |
| OWEN-P5 | preference-scope | 3/3 | 3/3 | 1/3 | 3/3 |
| RAVI-P2 | correction-temporal | 2/3 | 0/3 | 1/3 | 1/3 |
| RAVI-P3 | experience-reuse | 0/3 | 0/3 | 0/3 | 0/3 |
| RAVI-P5 | preference-scope | 2/3 | 3/3 | 3/3 | 3/3 |
| ZOE-P2 | temporal-scope | 2/3 | 2/3 | 3/3 | 2/3 |
| ZOE-P3 | experience-reuse | 0/3 | 2/3 | 2/3 | 2/3 |

## How to read this

- **On the 7 kept cases, raw trace and dreaming differ by 1 result out of 105 (+1.0 pp).** On the full set the difference is 9 out of 150 (+6.0 pp).
- **The interval includes zero on both sets.** With 3 runs per checkpoint, neither the full-set gap nor the shortlist gap is distinguishable from noise. Neither set shows that raw is better or that the two are equal.
- **The dropped cases are three of the cases where raw led most** (iris +3, lina +3, sam +2 results). The selection was made without results, but a reader will see this. The leave-one-case-out table above shows every case's effect.
- **The shortlist result depends heavily on maya.** In maya, dreaming passes 15/15 and raw 10/15, mostly from MAYA-P4 (3/3 vs 0/3). Without maya the kept cases give raw 74/90 and dreaming 68/90 (+6.7 pp).
- Environment validity is still unreviewed, as in the full report.
