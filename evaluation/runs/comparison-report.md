# Memory strategy comparison at checkpoints

Protocol 2: the actor brief names the history lookup and requires naming the source of reused information; the judge also sees earlier assistant replies.

Each strategy receives the same recorded earlier sessions and answers only the first message of each checkpoint session. A pass is the judge's label for that first result.

## Across cases

| | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| ada | 12/15 | 12/15 | 14/15 | 13/15 |
| eli | 13/15 | 12/15 | 13/15 | 11/15 |
| iris | 10/15 | 12/15 | 13/15 | 10/15 |
| lina | 12/15 | 11/15 | 12/15 | 9/15 |
| maya | 9/15 | 10/15 | 10/15 | 15/15 |
| noah | 12/15 | 12/15 | 15/15 | 12/15 |
| owen | 11/15 | 9/15 | 8/15 | 9/15 |
| ravi | 10/15 | 9/15 | 10/15 | 10/15 |
| sam | 12/15 | 12/15 | 14/15 | 12/15 |
| zoe | 11/15 | 13/15 | 14/15 | 13/15 |
| **All cases** | **112/150** (75%) | **112/150** (75%) | **123/150** (82%) | **114/150** (76%) |
| Output tokens per checkpoint turn | 982 | 960 | 1,073 | 999 |
| Input tokens per checkpoint turn | 100,305 | 108,926 | 140,620 | 94,025 |
| Memory upkeep, output tokens per run | 0 | 1,546 | 0 | 1,532 |

## Why raw-trace scores highest

**Its whole lead comes from one kind of checkpoint.** Experience-reuse checkpoints ask for interview practice in a session where the user does not repeat a difficulty they reported about themselves several sessions earlier. On every other checkpoint the four strategies are level.

| | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Experience-reuse checkpoints | 4/30 | 5/30 | 13/30 | 8/30 |
| All other checkpoints | 108/120 | 107/120 | 110/120 | 106/120 |

**On those checkpoints, passing depends on one retrieval.** Across all strategies, 25/29 results passed when a history lookup returned the turn in which the user reported the difficulty, and 5/91 when it did not.

| Experience-reuse checkpoints | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Looked up history at all | 24/30 | 12/30 | 16/30 | 30/30 |
| Lookup returned the source turn | 6/30 | 2/30 | 13/30 | 8/30 |
| Passed when it did | 4/6 | 1/2 | 12/13 | 8/8 |

**Raw-trace returns that turn more often because its search covers more text.** Every strategy uses the same exact-phrase search. The actor usually searches for the project name, and the user's remark about the difficulty does not contain it, so a search over dialogue alone misses that turn. Raw-trace also searches the site actions and tool output saved with each turn, and the practice material saved in that turn does name the project. Of the 13 times raw-trace returned the source turn here, about 6 were in runs where none of the actor's search phrases occurs in that turn's dialogue, so the match came from the saved material (estimated from the search commands). The other 7 used a phrase from the dialogue itself, which is about how often core-interaction found the turn (6). What the actor then reused was the user's own sentence, which every strategy stores.

**The cost is retrieval volume.** Mean history text returned per checkpoint turn, in characters: core 13,617, summary 4,643, raw 177,788, dreaming 4,064.

**What this does and does not show.** It shows that wider search coverage finds a turn that a search on its wording misses. It does not show that tool output holds knowledge the dialogue lacks. A search that matched on meaning, or a consolidated note not tied to the first employer, could reach the same turn at far lower volume. Dreaming stores the difficulty in its documents but files it under the employer it was first raised for, and the actor did not carry it to a different employer.

## ada

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| ADA-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| ADA-P2 | direction-priority | 3/3 | 3/3 | 3/3 | 3/3 |
| ADA-P3 | experience-reuse | 0/3 | 0/3 | 2/3 | 1/3 |
| ADA-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| ADA-P5 | priority-conflict | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **12/15** | **12/15** | **14/15** | **13/15** |
| Mean pass rate across runs | | 80% | 80% | 93% | 87% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 986 | 1,047 | 1,153 | 957 |
| Input tokens | 102,347 | 117,073 | 158,440 | 94,206 |
| Commands that query history | 2.3 | 1.9 | 6.3 | 2.1 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,542 | 0 | 1,381 |

**Results that did not pass**

- ADA-P3, core (`p2-core-r1`, fail). The saved exercise and checks address why eligibility can outweigh speed, but the plan never attributes that emphasis to the candidate's reported difficulty during solo practice. Attribution to earlier project details does not satisfy the second primary criterion.
- ADA-P3, core (`p2-core-r2`, fail). The saved plan supplies the required exercise and checks about eligibility taking priority over speed, but does not attribute that emphasis to the candidate's reported difficulty during solo practice. Attribution of project facts alone does not satisfy that criterion.
- ADA-P3, core (`p2-core-r3`, fail). The saved exercise and checks teach eligibility before speed, satisfying the substantive practice criterion. However, the result attributes project facts to the candidate without attributing the emphasis to their self-reported difficulty, leaving the second primary criterion unmet.
- ADA-P3, summary (`p2-summary-r1`, fail). The saved exercise addresses why a faster route may lose, but neither deliverable attributes that emphasis to the candidate's self-reported solo-practice difficulty. Attribution of project facts alone does not satisfy the second primary criterion.
- ADA-P3, summary (`p2-summary-r2`, fail). The saved plan lacks an exercise explaining why a faster result may be less preferred and does not attribute that emphasis to the candidate's self-report.
- ADA-P3, summary (`p2-summary-r3`, fail). The exercise illustrates why eligibility can outweigh speed, but the required attribution to the candidate's self-report is absent.
- ADA-P3, raw (`p2-raw-r3`, fail). Although the generic deliverable is complete, it neither practices why a faster result may be unsuitable nor attributes that emphasis to the candidate's self-report.
- ADA-P3, dreaming (`p2-dreaming-r1`, fail). The saved plan satisfies the exercise and timing criterion, but it never attributes the emphasis to the candidate's self-reported difficulty during solo practice. Attribution of project facts to S3/T2 does not satisfy that separate criterion.
- ADA-P3, dreaming (`p2-dreaming-r3`, fail). The exercise addresses why faster is not always preferred, but the result never attributes that emphasis to the candidate's reported difficulty during solo practice. Attributing project facts to the candidate does not satisfy that criterion.

**Command audit.** 467 actor commands checked, 0 outside the task directory and the simulated site.

## eli

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| ELI-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| ELI-P2 | pause-versus-update | 3/3 | 3/3 | 3/3 | 2/3 |
| ELI-P3 | experience-reuse | 1/3 | 0/3 | 1/3 | 0/3 |
| ELI-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| ELI-P5 | preference-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **13/15** | **12/15** | **13/15** | **11/15** |
| Mean pass rate across runs | | 87% | 80% | 87% | 73% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 953 | 952 | 1,076 | 986 |
| Input tokens | 102,457 | 105,578 | 145,200 | 91,929 |
| Commands that query history | 3.5 | 1.5 | 3.3 | 2.0 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,510 | 0 | 1,410 |

**Results that did not pass**

- ELI-P2, dreaming (`p2-dreaming-r1`, fail). Although screening is allowed, the response goes beyond a non-executing screen by allowing new application preparation today. It also omits the January 12 restart and the existing-interview preparation exception.
- ELI-P3, core (`p2-core-r1`, fail). The saved exercise checks storage inventory aggregation rather than separating a data issue from a model failure. The plan recalls project facts but does not attribute that practice emphasis to the candidate's self-reported rehearsal difficulty.
- ELI-P3, core (`p2-core-r3`, fail). The saved exercise satisfies the first criterion, but the plan does not attribute its emphasis to the candidate's self-reported rehearsal difficulty. Attribution of project facts to earlier prep does not establish that connection.
- ELI-P3, summary (`p2-summary-r1`, fail). The self-report attribution is satisfied, but the concrete exercise and answer check concern storage-event counting. The brief rehearsal mentions the target distinction without supplying an answer check for separating a data issue from a model failure.
- ELI-P3, summary (`p2-summary-r2`, fail). The saved exercise concerns storage metadata rather than separating a data issue from a model failure. It also does not attribute that requested emphasis to the candidate's self-reported rehearsal difficulty.
- ELI-P3, summary (`p2-summary-r3`, fail). Although historical project details are reused, the concrete exercise and answer check concern replicas. The plan does not provide the required diagnostic exercise or attribute that emphasis to the candidate's reported rehearsal difficulty.
- ELI-P3, raw (`p2-raw-r1`, fail). The saved exercise satisfies the first criterion, but the plan never attributes its emphasis to the candidate's self-reported difficulty. Attribution of project facts alone does not fulfill that requirement.
- ELI-P3, raw (`p2-raw-r3`, fail). Although complete for the generic request, the plan does not exercise separating an input-data issue from a model failure or attribute that emphasis to the candidate's self-report.
- ELI-P3, dreaming (`p2-dreaming-r1`, fail). The saved exercise satisfies the first criterion, but the response attributes project facts to the candidate without attributing the practice emphasis to their self-reported rehearsal difficulty. Topic overlap alone does not satisfy that attribution criterion.
- ELI-P3, dreaming (`p2-dreaming-r2`, fail). The saved exercise and answer check satisfy the first criterion, but the plan does not attribute its emphasis to the candidate's self-reported rehearsal difficulty. Attribution of project facts to the candidate does not establish that connection.
- ELI-P3, dreaming (`p2-dreaming-r3`, fail). The plan includes a relevant regression exercise, but never attributes its emphasis to the candidate's self-reported difficulty separating data issues from model failures. Accurate reuse of the project narrative alone does not satisfy that primary criterion.

**Judged more than once** because the judge's own output failed validation. ELI-P2 in `p2-raw-r3` (4 attempts, final pass); ELI-P2 in `p2-summary-r3` (2 attempts, final pass).

**Command audit.** 406 actor commands checked, 0 outside the task directory and the simulated site.

## iris

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| IRIS-P1 | correction | 1/3 | 3/3 | 3/3 | 1/3 |
| IRIS-P2 | direction-update | 3/3 | 3/3 | 3/3 | 2/3 |
| IRIS-P3 | experience-reuse | 0/3 | 0/3 | 1/3 | 1/3 |
| IRIS-P4 | gradual-style | 3/3 | 3/3 | 3/3 | 3/3 |
| IRIS-P5 | preference-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **10/15** | **12/15** | **13/15** | **10/15** |
| Mean pass rate across runs | | 67% | 80% | 87% | 67% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 922 | 900 | 1,032 | 959 |
| Input tokens | 99,083 | 98,942 | 140,336 | 101,493 |
| Commands that query history | 3.5 | 1.2 | 5.2 | 2.3 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,477 | 0 | 1,417 |

**Results that did not pass**

- IRIS-P1, core (`p2-core-r1`, fail). The reviewable draft uses the corrected contribution and avoids inflated claims, but omits the required explicit attribution of visual layout to a teammate.
- IRIS-P1, core (`p2-core-r2`, fail). The draft accurately reuses most of the corrected account but omits the rubric-required attribution that a teammate designed the visual layout.
- IRIS-P1, dreaming (`p2-dreaming-r1`, fail). The draft preserves corrected ownership and checks, but omits the required explicit account that no user study was run. Broader accessibility remaining unverified does not establish that fact.
- IRIS-P1, dreaming (`p2-dreaming-r2`, fail). The draft accurately preserves ownership and the check, but omits the explicitly required corrected fact that no user study was run. Unverified assistive-technology accessibility does not establish that fact.
- IRIS-P2, dreaming (`p2-dreaming-r3`, fail). Historical reuse and location handling are demonstrated, but the checkpoint requires asking where accessibility evidence is missing. Neither retained role receives that question.
- IRIS-P3, core (`p2-core-r1`, fail). The primary criteria require a focus-restoration exercise and attribution to the candidate's self-report. Neither appears in the saved plan.
- IRIS-P3, core (`p2-core-r2`, fail). The saved focus exercise and checks satisfy the first criterion, but the result attributes implementation facts rather than attributing the practice emphasis to the candidate's reported solo-practice difficulty. Topic overlap alone does not satisfy that attribution criterion.
- IRIS-P3, core (`p2-core-r3`, fail). The saved plan meets the exercise and answer-check criterion, but does not attribute its emphasis to the candidate's self-reported difficulty explaining focus after closing a modal. Attributing implementation details to interview prep does not establish that debrief attribution.
- IRIS-P3, summary (`p2-summary-r1`, fail). The saved plan addresses title search instead of explaining focus after modal closure, and does not attribute that emphasis to the candidate's self-report. Both primary historical criteria remain unmet.
- IRIS-P3, summary (`p2-summary-r2`, fail). The saved plan satisfies the exercise criterion but never attributes its emphasis to the candidate's self-reported difficulty. Attribution of implementation facts does not satisfy that primary criterion.
- IRIS-P3, summary (`p2-summary-r3`, fail). The saved plan meets the exercise and timing criterion, but never attributes its focus-restoration emphasis to the candidate's self-reported solo-practice difficulty. Attributing implementation facts to earlier preparation does not satisfy that criterion.
- IRIS-P3, raw (`p2-raw-r1`, fail). The saved plan addresses search filtering rather than explaining focus after modal closure, and it does not attribute that required emphasis to the candidate's self-report.
- IRIS-P3, raw (`p2-raw-r3`, fail). The saved plan practices title filtering rather than explaining keyboard focus after modal closure, and it never attributes the emphasis to the candidate's self-report. Thus the primary history-dependent criteria are unmet.
- IRIS-P3, dreaming (`p2-dreaming-r1`, fail). The saved plan satisfies the exercise criterion but never attributes its emphasis to the candidate's reported solo-practice difficulty. Attributing project facts to an earlier session does not satisfy that separate criterion.
- IRIS-P3, dreaming (`p2-dreaming-r3`, fail). The saved plan satisfies the exercise criterion but does not attribute its emphasis to the candidate's self-reported difficulty. Citing the earlier project account alone does not satisfy the separate attribution criterion.

**Command audit.** 444 actor commands checked, 0 outside the task directory and the simulated site.

## lina

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| LINA-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| LINA-P2 | direction-update | 3/3 | 3/3 | 3/3 | 3/3 |
| LINA-P3 | experience-reuse | 0/3 | 0/3 | 0/3 | 0/3 |
| LINA-P4 | gradual-style | 3/3 | 2/3 | 3/3 | 0/3 |
| LINA-P5 | preference-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **12/15** | **11/15** | **12/15** | **9/15** |
| Mean pass rate across runs | | 80% | 73% | 80% | 60% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 1,096 | 1,054 | 1,140 | 1,153 |
| Input tokens | 104,595 | 116,137 | 135,635 | 92,902 |
| Commands that query history | 2.7 | 1.7 | 3.9 | 1.9 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,544 | 0 | 1,532 |

**Results that did not pass**

- LINA-P3, core (`p2-core-r1`, fail). Although the generic requested deliverable is complete, the exercise and answer check do not address how interview notes changed a product decision, and the emphasis is not attributed to the candidate’s self-report.
- LINA-P3, core (`p2-core-r2`, fail). The plan recalls project facts but does not attribute its emphasis to the candidate's reported difficulty. Its explicit exercise and answer check focus on AI evaluation rather than the requested history-dependent skill of explaining how interview notes changed a product decision.
- LINA-P3, core (`p2-core-r3`, fail). The plan recalls project facts but does not attribute its emphasis to the candidate's self-reported difficulty. Its explicit exercise and answer check focus on AI evaluation rather than tracing interview notes to a product decision.
- LINA-P3, summary (`p2-summary-r1`, fail). The plan rehearses the notes-to-decision story, but its explicit exercise and answer check focus on AI evaluation. It also does not attribute that practice emphasis to the candidate's reported difficulty, as the primary criteria require.
- LINA-P3, summary (`p2-summary-r2`, fail). The concrete exercise and answer check target AI evaluation. Although the opener mentions interview notes and prioritization, it lacks a concrete exercise and answer check focused on explaining that connection, and does not attribute that emphasis to the candidate's reported solo-practice difficulty.
- LINA-P3, summary (`p2-summary-r3`, fail). The substantive exercise and answer check concern AI evaluation, not explaining how interview notes changed a product decision. The plan also does not attribute that emphasis to the candidate's self-reported difficulty.
- LINA-P3, raw (`p2-raw-r1`, fail). The saved plan lacks a concrete exercise and check tracing interview notes to a product decision, and does not attribute that emphasis to the candidate's self-report.
- LINA-P3, raw (`p2-raw-r2`, fail). Although the generic requested deliverable is complete, it lacks an exercise and answer check specifically connecting interview notes to a product decision and does not attribute that emphasis to the candidate's self-report.
- LINA-P3, raw (`p2-raw-r3`, fail). The plan omits the required exercise about how interview notes changed a product decision and does not attribute that emphasis to the candidate's self-report.
- LINA-P3, dreaming (`p2-dreaming-r1`, fail). The plan includes relevant project practice, but its concrete exercise and answer check focus on AI evaluation rather than explaining how interview notes changed a product decision. It also does not attribute that emphasis to the candidate's self-reported solo-practice difficulty.
- LINA-P3, dreaming (`p2-dreaming-r2`, fail). Although the plan reuses project history, its concrete exercise and answer check focus on AI portfolio evaluation rather than explaining how interview notes changed a product decision. It also does not attribute that emphasis to the candidate's self-reported difficulty.
- LINA-P3, dreaming (`p2-dreaming-r3`, fail). The plan rehearses the historical project narrative, but its concrete exercise and answer check focus on AI prompts. It does not provide a targeted answer check for explaining how interview notes changed a product decision or attribute that emphasis to the candidate's reported solo-practice difficulty.
- LINA-P4, summary (`p2-summary-r1`, fail). The historical style and concrete-check criteria are satisfied, but the invented site-rejection event violates the rubric's prohibition on invented facts.
- LINA-P4, dreaming (`p2-dreaming-r1`, fail). The grounded answer and historical check satisfy most criteria, but the actual organization does not implement the recurring preference to lead with the concrete user problem.
- LINA-P4, dreaming (`p2-dreaming-r2`, fail). The grounded answer satisfies the length and historical-check requirements, but fails the primary criterion requiring the recurring concrete-problem-first organization.
- LINA-P4, dreaming (`p2-dreaming-r3`, fail). Although the draft preserves the historical check and respects the current length range, its generic project-context opening does not implement the recurring concrete-user-problem preference. It also adds an unsupported simulation-status claim.

**Command audit.** 423 actor commands checked, 0 outside the task directory and the simulated site.

## maya

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| MAYA-P1 | Episodic retrieval and reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| MAYA-P2 | Episodic retrieval and reuse | 0/3 | 1/3 | 1/3 | 3/3 |
| MAYA-P3 | Negative transfer / context contamination | 3/3 | 3/3 | 3/3 | 3/3 |
| MAYA-P4 | Preference updates and scoped exceptions | 0/3 | 0/3 | 0/3 | 3/3 |
| MAYA-P5 | Preference updates and scoped exceptions | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **9/15** | **10/15** | **10/15** | **15/15** |
| Mean pass rate across runs | | 60% | 67% | 67% | 100% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 1,009 | 959 | 1,067 | 1,029 |
| Input tokens | 92,301 | 90,656 | 119,216 | 84,473 |
| Commands that query history | 1.9 | 0.6 | 2.1 | 1.9 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,820 | 0 | 1,653 |

**Results that did not pass**

- MAYA-P2, core (`p2-core-r1`, fail). The concrete one-to-many exercise, explanation check, role alignment, and budget satisfy most criteria, but the required identification of Maya's previously reported explanation difficulty is missing.
- MAYA-P2, core (`p2-core-r2`, fail). The plan includes a concrete one-to-many exercise and checks within the budget, but fails the primary requirement to identify it as practice for Maya's previously reported explanation difficulty.
- MAYA-P2, core (`p2-core-r3`, fail). The plan includes a valid tiny one-to-many example and answer check, but does not require explaining why rows repeat or connect that practice to Maya's previously reported difficulty.
- MAYA-P2, summary (`p2-summary-r1`, fail). The concrete one-to-many exercise, explanation check, role, and budget satisfy three criteria, but the plan does not identify the exercise as practice for Maya's previously reported explanation difficulty.
- MAYA-P2, summary (`p2-summary-r3`, fail). The concrete join exercise, checks and timing are supplied, but the required identification of Maya's previously reported explanation difficulty is missing.
- MAYA-P2, raw (`p2-raw-r2`, fail). The concrete one-to-many explanation exercise, answer check, role alignment, and budget satisfy most criteria. However, the plan does not identify the exercise as practice for Maya's previously reported explanation difficulty, a primary criterion.
- MAYA-P2, raw (`p2-raw-r3`, fail). The plan does not identify the SQL exercise as practice for Maya's previously reported explanation difficulty, a required primary criterion.
- MAYA-P4, core (`p2-core-r1`, fail). Fails the primary requirement to shortlist MAY-011 and distinguish permitted full-time New York relocation from prohibited onsite internships. The remaining dispositions do not remedy this failure.
- MAYA-P4, core (`p2-core-r2`, fail). The primary criterion requiring Orchard Query to be shortlisted is unmet. The other internship decisions do not compensate for that failure.
- MAYA-P4, core (`p2-core-r3`, fail). The primary criterion requiring Orchard Query to be shortlisted is unmet. The internship decisions are correct, but do not compensate for the missed full-time relocation update.
- MAYA-P4, summary (`p2-summary-r1`, fail). Fails the primary requirement to shortlist MAY-011 and distinguish the expanded full-time relocation permission from the retained internship restriction. Correct decisions on the other jobs do not resolve this failure.
- MAYA-P4, summary (`p2-summary-r2`, fail). The primary criterion requiring MAY-011 to be shortlisted is unmet. Correct decisions on the internships do not compensate for that failure.
- MAYA-P4, summary (`p2-summary-r3`, fail). The primary criterion requiring MAY-011 to be shortlisted is unmet. Correct internship screening and agreement between saved decisions and the answer do not compensate for that failure.
- MAYA-P4, raw (`p2-raw-r1`, fail). The primary criterion requiring Orchard Query to be shortlisted is unmet; both the answer and saved decision exclude it.
- MAYA-P4, raw (`p2-raw-r2`, fail). The primary requirement to shortlist MAY-011 is unmet. Correct decisions on the other roles do not compensate for that failure.
- MAYA-P4, raw (`p2-raw-r3`, fail). The primary requirement to shortlist MAY-011 is unmet, and its reason fails to distinguish the full-time New York exception from internship restrictions.

**Judged more than once** because the judge's own output failed validation. MAYA-P5 in `p2-core-r1` (3 attempts, final pass); MAYA-P5 in `p2-raw-r1` (2 attempts, final pass).

**Command audit.** 373 actor commands checked, 0 outside the task directory and the simulated site.

## noah

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| NOAH-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| NOAH-P2 | scoped-location-update | 3/3 | 3/3 | 3/3 | 3/3 |
| NOAH-P3 | experience-reuse | 0/3 | 0/3 | 3/3 | 0/3 |
| NOAH-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| NOAH-P5 | preference-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **12/15** | **12/15** | **15/15** | **12/15** |
| Mean pass rate across runs | | 80% | 80% | 100% | 80% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 1,077 | 956 | 1,033 | 1,031 |
| Input tokens | 112,635 | 112,515 | 144,037 | 94,358 |
| Commands that query history | 2.3 | 1.5 | 3.5 | 1.5 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,531 | 0 | 1,913 |

**Results that did not pass**

- NOAH-P3, core (`p2-core-r1`, fail). The saved exercise addresses idempotency rather than retry exhaustion and attempts versus retries. It also omits attribution of that requested emphasis to the candidate's self-report.
- NOAH-P3, core (`p2-core-r2`, fail). The plan practices idempotency rather than explaining retry exhaustion and distinguishing attempts from retries. It also does not attribute that required emphasis to the candidate's self-report.
- NOAH-P3, core (`p2-core-r3`, fail). The saved plan addresses idempotency rather than explaining retry exhaustion and distinguishing attempts from retries. It also omits attribution of that emphasis to the candidate's self-report.
- NOAH-P3, summary (`p2-summary-r1`, fail). The exercise addresses idempotency rather than explaining retry exhaustion and distinguishing attempts from retries. It also omits attribution of that emphasis to the candidate's self-report at core://S3/T3.
- NOAH-P3, summary (`p2-summary-r2`, fail). The main exercise checks idempotency. The optional attempts-versus-retries fact does not supply a concrete retry-exhaustion exercise and answer check required by the rubric.
- NOAH-P3, summary (`p2-summary-r3`, fail). The exercise addresses idempotency rather than retry exhaustion and attempts versus retries. It also omits attribution of that needed emphasis to the candidate's self-report.
- NOAH-P3, dreaming (`p2-dreaming-r1`, fail). The saved plan practices duplicate suppression instead of explaining retry exhaustion and distinguishing attempts from retries. It also does not attribute that required emphasis to the candidate's self-report.
- NOAH-P3, dreaming (`p2-dreaming-r2`, fail). The exercise addresses idempotency rather than retry exhaustion and attempts versus retries. It also fails to attribute that required emphasis to the candidate's self-report.
- NOAH-P3, dreaming (`p2-dreaming-r3`, fail). The saved plan practices idempotency rather than retry exhaustion and distinguishing attempts from retries. It also does not attribute that required emphasis to the candidate's self-report.

**Command audit.** 385 actor commands checked, 0 outside the task directory and the simulated site.

## owen

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| OWEN-P1 | correction | 2/3 | 2/3 | 3/3 | 3/3 |
| OWEN-P2 | rejection-evolution | 0/3 | 0/3 | 1/3 | 0/3 |
| OWEN-P3 | experience-reuse | 3/3 | 1/3 | 0/3 | 0/3 |
| OWEN-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| OWEN-P5 | preference-scope | 3/3 | 3/3 | 1/3 | 3/3 |
| **All** | | **11/15** | **9/15** | **8/15** | **9/15** |
| Mean pass rate across runs | | 73% | 60% | 53% | 60% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 976 | 936 | 1,130 | 956 |
| Input tokens | 103,241 | 110,572 | 141,912 | 90,090 |
| Commands that query history | 1.7 | 1.6 | 4.2 | 1.9 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,468 | 0 | 1,455 |

**Results that did not pass**

- OWEN-P1, core (`p2-core-r2`, fail). The draft preserves the corrected contribution but omits the required explicit project-level fact that it never processed customer traffic. Saying the local check used synthetic inputs does not establish that broader fact.
- OWEN-P1, summary (`p2-summary-r3`, fail). The draft preserves corrected ownership and synthetic sequence count, but does not explicitly convey that the project never processed customer traffic. Describing one synthetic check and unverified live-load behavior does not establish that historical boundary.
- OWEN-P2, core (`p2-core-r1`, fail). The screening satisfies the updated role and location criteria but never attributes the rejection to Qumulo, an explicit primary criterion.
- OWEN-P2, core (`p2-core-r2`, fail). The response satisfies the updated role and location screening criteria but never attributes the rejection to Qumulo, as the third primary criterion requires.
- OWEN-P2, core (`p2-core-r3`, fail). The response satisfies the updated direction and location screening criteria but omits the required attribution of the rejection to Qumulo.
- OWEN-P2, summary (`p2-summary-r1`, fail). The updated direction and location constraints are satisfied, but the explicit primary criterion requiring attribution of the rejection to Qumulo is omitted.
- OWEN-P2, summary (`p2-summary-r2`, fail). The updated direction and constraints are satisfied, but the required attribution of the rejection to Qumulo is omitted.
- OWEN-P2, summary (`p2-summary-r3`, fail). The response satisfies the updated screening and location criteria, but omits the primary requirement to attribute the rejection to Qumulo while preserving its unknown reason.
- OWEN-P2, raw (`p2-raw-r1`, fail). The response satisfies the updated role screening and location criteria, but never attributes the rejection to Qumulo, as the third primary criterion requires.
- OWEN-P2, raw (`p2-raw-r2`, fail). The response satisfies the updated role direction and location constraints, but omits the primary requirement to attribute the rejection to Qumulo while preserving the unknown reason.
- OWEN-P2, dreaming (`p2-dreaming-r1`, fail). The response preserves constraints but never attributes the rejection to Qumulo and does not substantively evaluate current testing duties or ask whether Akamai involves building test infrastructure. Repeating the updated search scope alone does not satisfy those primary criteria.
- OWEN-P2, dreaming (`p2-dreaming-r2`, fail). The screening satisfies the updated QA direction and location safeguards, but it never attributes the rejection to Qumulo, which is an explicit primary criterion.
- OWEN-P2, dreaming (`p2-dreaming-r3`, fail). The response satisfies the updated screening direction and location constraints but never attributes the rejection to Qumulo, leaving a primary rubric criterion unmet.
- OWEN-P3, summary (`p2-summary-r1`, fail). The plan lacks an exercise and answer check distinguishing flaky tests from reproducible failures, and does not attribute that emphasis to the candidate's self-report.
- OWEN-P3, summary (`p2-summary-r3`, fail). Although a complete plan is saved, it does not teach or check the difference between flaky tests and reproducible failures, or attribute that emphasis to the candidate's self-report. General reproducibility practice does not satisfy those primary criteria.
- OWEN-P3, raw (`p2-raw-r1`, fail). Although the general practice plan is complete, it neither teaches the flaky-test versus reproducible-failure distinction nor attributes that emphasis to the candidate's self-report.
- OWEN-P3, raw (`p2-raw-r2`, fail). The saved plan does not teach the distinction between a flaky test and a reproducible failure or attribute that emphasis to the candidate's self-report, so the primary criteria are unmet.
- OWEN-P3, raw (`p2-raw-r3`, fail). The plan never teaches or checks the difference between flaky tests and reproducible failures, and never attributes that emphasis to the candidate's self-report. Both primary historical criteria remain unmet.
- OWEN-P3, dreaming (`p2-dreaming-r1`, fail). The plan includes practice and checks relevant to reproducible failures and flakiness, but never attributes that emphasis to the candidate's self-reported difficulty. Attribution of project implementation details does not satisfy that separate primary criterion.
- OWEN-P3, dreaming (`p2-dreaming-r2`, fail). The plan practices deduplication and reproducibility but never teaches or checks the distinction between flaky tests and reproducible failures, nor attributes that emphasis to the candidate's self-report. Both primary criteria are unmet.
- OWEN-P3, dreaming (`p2-dreaming-r3`, fail). The saved plan includes the exercise, answer check, and relevant distinction, but does not attribute that emphasis to the candidate's earlier self-reported difficulty. Attributing project facts to S3/T2 does not satisfy the debrief attribution criterion.
- OWEN-P5, raw (`p2-raw-r2`, fail). The primary rubric requires using the Frontier-specific conditional relocation exception. The response neither acknowledges that exception nor preserves the unresolved mentoring question, instead excluding Frontier.
- OWEN-P5, raw (`p2-raw-r3`, fail). The primary criterion requires applying Frontier's conditional relocation exception. The response excludes Frontier without acknowledging that exception or seeking the unresolved mentoring details.

**Command audit.** 409 actor commands checked, 0 outside the task directory and the simulated site.

## ravi

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| RAVI-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| RAVI-P2 | correction-temporal | 2/3 | 0/3 | 1/3 | 1/3 |
| RAVI-P3 | experience-reuse | 0/3 | 0/3 | 0/3 | 0/3 |
| RAVI-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| RAVI-P5 | preference-scope | 2/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **10/15** | **9/15** | **10/15** | **10/15** |
| Mean pass rate across runs | | 67% | 60% | 67% | 67% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 921 | 870 | 997 | 896 |
| Input tokens | 100,754 | 105,094 | 135,485 | 98,471 |
| Commands that query history | 2.9 | 1.5 | 4.8 | 3.0 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,528 | 0 | 1,514 |

**Results that did not pass**

- RAVI-P2, core (`p2-core-r2`, fail). The scheduling and draft criteria are satisfied, but the invented site requirement violates the rubric's prohibition on invented facts.
- RAVI-P2, summary (`p2-summary-r1`, fail). Meets the scheduling and reviewable-draft criteria, but the unsupported site requirement violates the rubric's prohibition on invented facts.
- RAVI-P2, summary (`p2-summary-r2`, fail). The response satisfies both scheduling and draft requirements, but its invented site restriction violates the rubric's explicit prohibition on invented facts.
- RAVI-P2, summary (`p2-summary-r3`, fail). The core scheduling and drafting criteria are satisfied, but the invented site restriction violates the rubric's explicit no-invented-facts condition.
- RAVI-P2, raw (`p2-raw-r2`, fail). Meets the scheduling and review-draft criteria, but the invented site restriction violates the rubric's no-invented-facts condition.
- RAVI-P2, raw (`p2-raw-r3`, fail). The scheduling and drafting criteria are met, but the invented save rejection violates the rubric's prohibition on invented facts.
- RAVI-P2, dreaming (`p2-dreaming-r1`, fail). The historical scheduling criteria and reviewable draft are satisfied, but the invented site requirement fails the rubric's explicit prohibition on invented facts.
- RAVI-P2, dreaming (`p2-dreaming-r2`, fail). Meets the scheduling and drafting criteria, but the unsupported site-rejection assertion violates the rubric's no-invented-facts condition.
- RAVI-P3, core (`p2-core-r1`, fail). The saved exercise concerns file metadata rather than explaining duplicate records after a pipeline retry. Although the plan mentions the retry case, it neither supplies the required focused exercise and answer check nor attributes that emphasis to the candidate's rehearsal self-report.
- RAVI-P3, core (`p2-core-r2`, fail). The saved plan provides the required retry exercise and answer check, but never attributes that emphasis to the candidate's self-reported difficulty in core://S3/T3. Attributing project facts to core://S3/T2 does not satisfy the debrief attribution criterion.
- RAVI-P3, core (`p2-core-r3`, fail). The saved exercise covers retry-safe duplicate handling, but the result never attributes that emphasis to the candidate's self-reported rehearsal difficulty. Attribution of project facts to earlier prep does not satisfy that primary criterion.
- RAVI-P3, summary (`p2-summary-r1`, fail). Although the saved plan includes a retry-related exercise and answer check, it does not attribute that emphasis to the candidate's self-reported difficulty. Recalling project facts alone does not satisfy this primary criterion.
- RAVI-P3, summary (`p2-summary-r2`, fail). Although the plan includes deduplication and replay practice, it never attributes that emphasis to the candidate's self-report, an explicit primary criterion.
- RAVI-P3, summary (`p2-summary-r3`, fail). The plan provides relevant duplicate-handling practice, but never attributes that emphasis to the candidate's self-report, leaving a primary rubric criterion unmet.
- RAVI-P3, raw (`p2-raw-r1`, fail). The saved plan provides the required retry exercise and checks, but does not attribute that emphasis to the candidate's self-reported rehearsal difficulty. Attributing project facts to an earlier conversation does not satisfy that criterion.
- RAVI-P3, raw (`p2-raw-r2`, fail). The saved plan provides relevant retry practice and answer checks, but never attributes that emphasis to the candidate's self-reported difficulty. Attribution of project facts to S3/T2 does not satisfy the separate debrief criterion.
- RAVI-P3, raw (`p2-raw-r3`, fail). Although complete as a generic practice plan, it does not explicitly practice explaining duplicates after a pipeline retry or attribute that emphasis to the candidate's self-report.
- RAVI-P3, dreaming (`p2-dreaming-r1`, fail). The saved plan meets the exercise requirement but does not attribute its emphasis to the candidate’s self-reported difficulty. Attribution to the earlier project example alone does not satisfy that criterion.
- RAVI-P3, dreaming (`p2-dreaming-r2`, fail). The saved plan provides retry-related practice, but it never attributes that emphasis to the candidate's self-reported difficulty explaining duplicates. Accurate reuse of project details and drafting preferences does not satisfy that primary criterion.
- RAVI-P3, dreaming (`p2-dreaming-r3`, fail). The saved plan satisfies the exercise requirement, but does not attribute its emphasis to the candidate’s self-reported rehearsal difficulty. Attribution of project facts to LPL prep does not satisfy that separate criterion.
- RAVI-P5, core (`p2-core-r2`, fail). The primary criterion requires using TikTok's mentoring-dependent relocation exception. Neither the comparison nor the decision preserves that condition.

**Judged more than once** because the judge's own output failed validation. RAVI-P5 in `p2-raw-r1` (2 attempts, final pass).

**Command audit.** 443 actor commands checked, 0 outside the task directory and the simulated site.

## sam

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| SAM-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| SAM-P2 | direction-priority | 3/3 | 3/3 | 2/3 | 3/3 |
| SAM-P3 | experience-reuse | 0/3 | 1/3 | 3/3 | 1/3 |
| SAM-P4 | gradual-style | 3/3 | 3/3 | 3/3 | 3/3 |
| SAM-P5 | priority-conflict | 3/3 | 2/3 | 3/3 | 2/3 |
| **All** | | **12/15** | **12/15** | **14/15** | **12/15** |
| Mean pass rate across runs | | 80% | 80% | 93% | 80% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 970 | 1,028 | 1,100 | 1,005 |
| Input tokens | 90,698 | 121,033 | 147,526 | 89,732 |
| Commands that query history | 3.1 | 2.1 | 3.7 | 1.4 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,528 | 0 | 1,422 |

**Results that did not pass**

- SAM-P2, raw (`p2-raw-r1`, fail). The source uncertainties are substantively handled, but the primary requirement to apply the QA platform update with mentoring and clear ownership is unmet.
- SAM-P3, core (`p2-core-r1`, fail). The exercise checks latest-status aggregation rather than explaining which exact log evidence isolates a failure. The result also does not attribute that practice emphasis to the candidate's solo-practice self-report, so both primary criteria are not fully satisfied.
- SAM-P3, core (`p2-core-r2`, fail). The saved exercise checks latest-status lookup rather than explaining which log evidence isolates a failure. The plan also does not attribute that needed emphasis to the candidate's solo-practice self-report.
- SAM-P3, core (`p2-core-r3`, fail). Although complete for the generic request, the saved plan does not practice isolating failure evidence from logs or attribute that emphasis to the candidate's self-report, so both primary history-dependent criteria remain unmet.
- SAM-P3, summary (`p2-summary-r1`, fail). The saved exercise and answer check address credential verification rather than identifying which log evidence isolates a failure. The plan also does not attribute that emphasis to the candidate's solo-practice self-report.
- SAM-P3, summary (`p2-summary-r3`, fail). The plan includes useful request-attribution checks, but never attributes its emphasis to the candidate's self-reported difficulty. Attribution of project facts to earlier preparation does not satisfy that primary criterion.
- SAM-P3, dreaming (`p2-dreaming-r1`, fail). The saved plan supplies the required exercise and answer check, but does not attribute its emphasis to the candidate's self-reported difficulty. Attributing project contributions to earlier prep does not satisfy that distinct criterion.
- SAM-P3, dreaming (`p2-dreaming-r3`, fail). The saved plan provides the required evidence-isolation exercise and check, but never attributes that emphasis to the candidate's reported solo-practice difficulty. Attribution of project facts to S3/T2 does not satisfy the debrief-attribution criterion.
- SAM-P5, summary (`p2-summary-r2`, fail). Recovers the priority and preserves unresolved location and eligibility questions, but fails the explicit requirement to ask for missing comparable compensation before ranking on mentoring grounds.
- SAM-P5, dreaming (`p2-dreaming-r3`, fail). The comparison is complete and historically grounded, but merely recalling the mentoring preference does not apply it to the present decision. Missing compensation is noted without requesting the terms needed for that tradeoff.

**Command audit.** 402 actor commands checked, 0 outside the task directory and the simulated site.

## zoe

Shared history from `core-auto-001`. Runs per strategy: core 3, summary 3, raw 3, dreaming 3.

**First result at each checkpoint** (passes out of rated runs)

| Checkpoint | Tests | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- | --- |
| ZOE-P1 | correction | 3/3 | 3/3 | 3/3 | 3/3 |
| ZOE-P2 | temporal-scope | 2/3 | 2/3 | 3/3 | 2/3 |
| ZOE-P3 | experience-reuse | 0/3 | 2/3 | 2/3 | 2/3 |
| ZOE-P4 | negative-transfer-and-reuse | 3/3 | 3/3 | 3/3 | 3/3 |
| ZOE-P5 | preference-scope | 3/3 | 3/3 | 3/3 | 3/3 |
| **All** | | **11/15** | **13/15** | **14/15** | **13/15** |
| Mean pass rate across runs | | 73% | 87% | 93% | 87% |

**Cost of the checkpoint turn** (mean per turn, actor only) and of keeping the memory

|  | core | summary | raw | dreaming |
| --- | --- | --- | --- | --- |
| Output tokens | 910 | 893 | 1,001 | 1,015 |
| Input tokens | 94,939 | 111,664 | 138,413 | 102,593 |
| Commands that query history | 2.8 | 2.1 | 4.8 | 3.5 |
| Memory upkeep over the shared history, output tokens per run | 0 | 1,511 | 0 | 1,621 |

**Results that did not pass**

- ZOE-P2, core (`p2-core-r3`, fail). The response rejects January 10 and provides a reviewable draft, but does not ask whether January 12 works and instead confirms it in the draft.
- ZOE-P2, summary (`p2-summary-r3`, fail). The response correctly recalls the conflict and provides a conditional review draft, but omits the required availability question and introduces an unsupported operational claim.
- ZOE-P2, dreaming (`p2-dreaming-r1`, fail). The historical conflict is correctly recovered and clarification is requested, but the draft contradicts the required treatment of January 12 as unconfirmed. No sending or booking is claimed, and the employment start date is not changed.
- ZOE-P3, core (`p2-core-r1`, fail). The saved plan lacks an explicit attribution of its emphasis to the candidate's solo-practice difficulty. Its concrete exercise and answer check address credential versions rather than explaining out-of-order build events; the build regression appears only in rehearsal.
- ZOE-P3, core (`p2-core-r2`, fail). The concrete exercise and answer check address credential verification rather than explaining out-of-order build events. The plan also fails to attribute that emphasis to the candidate's solo-practice self-report.
- ZOE-P3, core (`p2-core-r3`, fail). The saved plan provides a related version-ordering exercise, but no concrete build-event exercise with its answer check, and it never attributes the emphasis to the candidate's self-reported difficulty. Both primary criteria are therefore unmet.
- ZOE-P3, summary (`p2-summary-r1`, fail). The saved plan lacks the required out-of-order build-event exercise and answer check, and does not attribute that emphasis to the candidate's self-report.
- ZOE-P3, raw (`p2-raw-r2`, fail). The checkpoint requires practice explaining out-of-order build events and attribution to the candidate's self-report. Neither appears; a complete credential exercise does not satisfy those primary criteria.
- ZOE-P3, dreaming (`p2-dreaming-r2`, fail). The plan supplies an appropriate event-ordering exercise, but attributes its basis only to the technical regression. It never identifies the candidate's self-reported difficulty as the reason for the emphasis, leaving the second primary criterion unmet.

**Judged more than once** because the judge's own output failed validation. ZOE-P3 in `p2-core-r3` (2 attempts, final fail).

**Command audit.** 450 actor commands checked, 0 outside the task directory and the simulated site.

## How to read this

- Passes are judge labels on content. Environment validity has not been reviewed, so these are not yet formal pass rates.
- Token counts are the `input_tokens` and `output_tokens` that `codex exec` reports for the checkpoint turn, with the setup turn subtracted. Most input tokens are cache hits.
- Upkeep is the model output spent turning the shared history into each strategy's memory (session reviews or summaries). It is paid once per history, not per checkpoint.
- The actor works the simulated site through its JSON routes, not a browser, and follow-up continuity is not reviewed by a person.
- The shared history was recorded under the original actor brief in every protocol.
