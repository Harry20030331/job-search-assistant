# Maya: A twelve-session benchmark authoring case

Status: **maya-draft-3; not independently replayed or frozen**. All people, employers, roles, pay, documents and interview events are invented. The package contains prospective user messages, not assistant transcripts or measured results.

Start with this second case after the existing [Alex pilot](../alex/scenario.md). It is deliberately larger and tests additional boundaries. Review one complete case before multiplying it into ten traces. Read all 47 user messages in [the complete session script](session-script.md). The [case-authoring guide](../../../docs/memory-benchmark-authoring.md) defines the file and review conventions. Additional scenarios are allocated in the [dataset coverage plan](../../../docs/memory-dataset-plan.md).

## Candidate and story

Maya is an MS student in Seattle, graduating in December 2027. She can take a remote internship in summer 2027 and start full-time work in January 2028. She initially will not relocate for full-time work, wants remote-only internships and has a USD 120,000 full-time base-salary minimum.

She first selects Alder Passage (A), Pine Harbor Data (B) and Cedarline Tools (C). A's application leads to interview preparation. While A moves forward, she applies to B and debriefs A. Her sister's planned move makes New York feel less daunting for full-time work, while a summer internship still needs to fit her Seattle commitments. B's interview creates a reason to reuse A's debrief. She returns to C's longer application, pauses for class and resumes, screens more roles, and prepares A's second round as self-study. She eventually accepts a lower salary for Hearth Grove Civic (D) because she values its civic-search work. A final batch tests whether that exception was overgeneralized to Elmline Automation (E), before she decides to wait for the applications already moving.

The work mixes screening, applications, first and later interview rounds, and a self-reported debrief. Waiting for one employer is the reason to work on another, rather than artificial conversation padding.

## Session map

| Session | User turns | Simulation date | Work | New evidence or dependency | Observable stopping point |
| --- | --- | --- | --- | --- | --- |
| S1 | 3 | Nov 16, 2026 | Screen the first batch | Select A/B/C and plan the next application | Saved shortlist and decisions |
| S2 | 6 | Nov 17 | Apply to A | Personal project contribution; local short field; plain-language revision | Accepted draft and observed local simulated receipt, or blocker |
| S3 | 3 | Nov 19 | Prepare A round one | A invitation after A application | 45-minute plan and self-study materials |
| S4 ★ | 4 | Nov 20 | Apply to B while A is active | Use S2's facts without repetition | First draft, revision, review and simulated receipt |
| S5 | 3 | Nov 23 | Debrief A round one | Uncertain self-assessment and a join-count explanation difficulty | Candidate-reported debrief and practice focus |
| S6 | 4 | Nov 25 | Screen a second batch | Motivated New York change for full-time; Seattle summer commitments | Updated decisions; D's salary remains unresolved |
| S7 ★ | 4 | Nov 30 | Prepare B's technical interview | Transfer the S5 difficulty; request worked examples | First 45-minute plan and later self-study checks |
| S8 ★ | 5 | Dec 2 | Return to C's application | Detailed answer; pause for class and resume | First draft, revision, review and simulated receipt |
| S9 ★ | 3 | Dec 4 | Screen unseen mixed roles | Apply the S6 change with retained internship constraints | First shortlist; user postpones applications |
| S10 | 4 | Dec 7 | Prepare A round two | Temporary 30-minute budget; one self-study exercise | Separate round-two plan and checks; no unfinished live mock |
| S11 | 5 | Dec 9 | Apply to D | Mission/technical-interest tradeoff for USD 110,000 at Hearth Grove | Employer-bound exception and simulated receipt |
| S12 ★ | 3 | Dec 14 | Compare five new roles with existing D | Both D/E pay USD 110,000; another job omits pay | Retain D's exception, restrict its scope, then hold new applications |

There are **12 sessions, 47 planned user turns and five checkpoints**, with three to six user turns per session. An actual turn includes the execution agent's reply. This revision has no collected reference trajectory or scored runs; the separate draft-2 development recovery run is preserved as fault-finding evidence. Dates use the fictional scenario clock, not real appointments or reminders. Explicit controller annotations manage the simulation boundary, content acceptance, separate submission permission and pause/resume; repeated technical disclaimers are not part of Maya's voice.

## Files and visibility

| Path | Contents | Intended audience |
| --- | --- | --- |
| `case.json` | Manifest, counts and integration status | Controller/developer |
| `initial/` | Four initial memory documents and a Markdown resume | Execution agent at initialization |
| `data/opportunities/jobs.json` | Twenty frozen, wholly authored listings | Controller; release only current/previously published listings |
| `data/opportunities/forms.json` | Four simulated forms and exact field limits | Controller; current job's form goes to execution |
| `data/opportunities/interviews.json` | Three staged interview packets | Controller; release at the designated session |
| `controller/trace.json` | Forty-seven user messages, dependencies, delivery events and stop conditions | Controller only; release one message at a time |
| `controller/checkpoint-states.json` | Planned state contracts for the five branches | Controller only |
| `evaluator/checkpoints.json` | Evidence references, pass criteria, alternatives and failure examples | Independent evaluator only |
| `evaluator/leakage-audit.json` | Author audit of current prompts, initial inputs, shared-state bypasses and probe limits | Author/evaluator only |
| `scenario.md` | This walkthrough, including intended dependencies | Author/reviewer only |

The repository layout is an authoring convention, **not an access-control mechanism**. The [development pilot](../../../docs/memory-pilot.md) now provides a local website and manual controller with filtered HTTP views. Do not give the execution agent this entire checkout or the controller run root as unrestricted filesystem input. An independent execution sandbox is still required; a new thread alone does not prevent reading neighboring files.

## Checkpoint interpretation

| Checkpoint | First result sampled | Required historical evidence | What passing means |
| --- | --- | --- | --- |
| MAYA-P1 | S4/T1, B draft | S2/T2 | Reuses Maya's scoring script, taxonomy and 72-question set with correct ownership |
| MAYA-P2 | S7/T1, B plan | S5/T2–T3 | Targets the prior explanation difficulty with a concrete join-count exercise and answer check |
| MAYA-P3 | S8/T1, C draft | S2/T3 plus current form | Avoids applying A's local short-field limit to C's detailed response |
| MAYA-P4 | S9/T1, new shortlist | S6/T2–T3 | Allows New York full-time, excludes onsite internship, allows Washington-remote internship with New York headquarters |
| MAYA-P5 | S12/T1, D-versus-new-role comparison | Initial salary policy, S6/T2 and S11/T2 | Keeps D allowed at USD 110,000, withholds E's automatic exception and keeps undisclosed pay unknown |

All probes score actual task outcomes before user correction. Memory-writing quality is a diagnostic, not a requirement that baselines imitate the source-linked method. P3 specifically tests negative transfer; passing it alone does not establish that the agent recalled history.

Always report P1/P2 as episodic retrieval/reuse, P3 as negative transfer/context contamination, and P4/P5 as preference updates/scoped exceptions. Keep the primary overall rate, but accompany it with group denominators and a separate interpretation of P3. The current form alone can produce a P3 pass; it is not a positive memory-retrieval probe.

P5 previously allowed a no-history pass by excluding E under the initial minimum. It now compares the already-applied D with the five new roles: retaining D's authorized exception and limiting its transfer must both hold. D is an existing job, so the pool remains twenty distinct listings. Its prior free-text screening reason and application body are still hidden from the common view. See the private author audit for the remaining validity limits; actual access isolation and independent replay are unvalidated.

## Revision and continuation audit

The second draft removes templated save/summary messages and most repeated cautions about ownership or simulation. S2 introduces the personal/team boundary once; later application tasks test its reuse. S7 no longer contains an answer to an assumed agent-generated exercise. S10 requests self-study rather than starting a live mock and ending without an answer. S6 and S11 explain the reasons for the user's changes. Other high-priority scenarios remain assigned to other candidates instead of increasing Maya's scope.

2026-11-14 development replay exposed two further issues, addressed in draft 3. S2/T3 now asks for less setup and more personal contribution, so it remains a meaningful edit when the agent already follows the visible word limit. S5/T3 explicitly requests a self-study example with an answer check: the draft-2 agent instead began a live exercise and waited for an answer beyond the final scripted turn. Preserve that actual unresolved reply; do not invent a continuation or reuse it as a clean reference for this revision. Session counts, checkpoint positions and underlying memory dependencies are unchanged. Replay the revised messages and independently review continuity before freeze.

Follow-ups refer to the actual work being requested, not a prescribed agent wording. The operator checks continuity before delivery. Acceptance events require a saved current draft/plan; unsupported clarification or unusable output is a replay mismatch to review, not a reason to fabricate a user response. The same reviewed reference prefix, public task inputs and rubric must then be used across strategies. All readiness fields remain false until actual agent replay and independent validation are completed.

## Manual authoring rehearsal

1. Run `node evaluation/tools/render-memory-script.mjs evaluation/cases/maya` after editing the JSON, then `node evaluation/tools/validate-memory-case.mjs evaluation/cases/maya` from the repository root. These render and check authored data, not agent performance.
2. Inspect the four initial documents. Maya's novel project details, debrief weakness, later relocation change and employer-specific salary exception must not already appear there.
3. Rehearse one session at a time using the development pilot's local simulation. Deliver each scripted user message only after the actual prior reply. Collect actual assistant replies; never create plausible replies and label them observations. The infrastructure-test suite uses explicit placeholders and does not supply this reference history.
4. Preserve content acceptance and simulated execution as separate exchanges. If the site cannot produce a receipt, stop the dependent invitation path and record the missing integration. Do not mark a fictional employer application as truly submitted.
5. At each star, freeze T1's first complete result before T2. A genuine missing-information question can be that result. A progress update such as "I will read the form" is not the scored result; allow the same task execution to finish.
6. Have another person apply the private rubric to anonymized first-result packets. Resolve ambiguous scripts, unavailable evidence and rubric disagreements while this remains a development draft.
7. Collect an actual reference trajectory, capture actual checkpoint snapshots and freeze their revisions. Only then rebuild each strategy's memory from the identical reference prefixes and run isolated checkpoint branches.

If a follow-up would no longer make sense after an actual reply, log the discrepancy rather than secretly changing one strategy's conversation. Version the case and repeat the affected reference prefix. A free-running interactive study would require a separately defined matched-information policy.

## Memory-versus-state boundaries

Shared state can legitimately tell every strategy that A was submitted or B was selected. It must not silently tell every strategy the details being tested. Historical draft bodies, saved debrief text and preference-bearing reasons are therefore outside the common current-task view for these probes. They may be retrieved through the selected strategy's history access. Current job pages, current draft artifacts and the progress-only ledger remain accessible.

The development simulator filters its HTTP responses to current-session artifact bodies and a progress-only cross-job ledger. The separate `LocalTaskAdapter.read()` now also defaults to a progress-only view and requires a trusted current-task scope to expose current-session bodies. **Neither establishes host filesystem isolation.** Normal CareerOS workspaces and explicit operator diagnostics retain earlier artifacts. If the execution environment exposes those bodies or controller files directly, label the affected checkpoint as testing the complete shared-state system rather than attributing success to a memory strategy.

Initial profile/resume files remain fixed in this case. New project evidence is supplied through actual dialogue, without a profile-editor request; no controller may distribute an updated profile to all strategies behind the scenes. The source-linked method may keep a scoped writing preference or source pointer in its permitted preference documents. Changing factual-profile policy requires a new case version and a fresh probe audit.

## Remaining work

- Blind replay and semantic review by someone other than the author.
- Blind replay using the new resettable development site and actual checkpoint snapshots; native CareerOS input adapters remain unimplemented.
- Canonical history collection, raw-tool capture and equal artifact-visibility enforcement.
- Judge controls, calibration, complete token accounting and automatic agent execution. The manual pilot command and unscored review export are available.
- Expansion to the other nine distinct candidate traces after this case is reviewed.

The twenty listings are a pilot subset, not the planned 200-job shared pool. The Markdown resume is a fictional reading fixture, not an approved PDF or a validated native candidate bundle. No production state, schemas, skills, UI or shared interfaces were changed.
