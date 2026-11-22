# Memory benchmark case inventory

2026-11-22 layout update. Ten main candidates have authored case files: Maya plus Noah, Lina, Owen, Iris, Ravi, Zoe, Eli, Ada and Sam. Alex remains a separate feasibility pilot. Initial data is under `data/profile/` and `data/opportunities/`. Source-derived cases carry selected field provenance under `data/opportunities/source-provenance.json`. See [the Chinese handoff](../../docs/erica-evaluation-handoff.md).

The new cases total 90 sessions, 270 planned user messages and 45 checkpoints. Each has an invented profile and resume, twenty source-derived simulated jobs, local forms, two authored interview packets, a user-only session script, private rubrics, planned checkpoint state contracts and leakage-review notes. Combined with Maya, the main authoring inventory has 102 sessions, 317 planned user messages and 50 checkpoints. These are authoring counts, not observed execution turns or scored results.

| Case | Main authoring focus |
| --- | --- |
| Noah | Correct an estimated project account before reusing it in another application |
| Lina | Gradual concrete-example writing preferences and corrected product-research evidence |
| Owen | Deliberate broadening after a rejection without fabricated recruiter reasons |
| Iris | Frontend ownership, accessibility examples and gradual style |
| Ravi | Corrected data-evaluation details and time-bounded interview availability |
| Zoe | One-day scheduling restriction without a permanent availability change |
| Eli | Temporary application pause while existing interview preparation continues |
| Ada | Mentoring/location tradeoffs without inventing an accepted offer |
| Sam | Repeated writing feedback and mentoring/compensation comparison priorities |

Nine new drafts passed structural validation and the runtime case loader. Noah now has a [completed development replay](../../docs/noah-development-replay.md): ten sessions, 29 actual replies, five first-result captures and three local receipts. The other eight new cases remain unreplayed; none of the nine is frozen. They share a session skeleton, and the temporal/offer stories are initial coverage drafts rather than demonstrated calendar/offer workflows. Review narrative diversity, candidate-to-job eligibility and actual reply continuity before release. An application blocked by missing or incompatible evidence must stop the dependent invitation; do not manufacture approval, submission, receipts or replies to follow the script. Source compensation text can remain unparsed; numeric null is never salary zero.

Use `node evaluation/tools/validate-memory-case.mjs evaluation/cases/noah` for structural checks. The same command accepts each case directory. For an isolated manual-development run, use the existing `memory:pilot init --root <new-absolute-directory> --case evaluation/cases/noah --strategy source-linked-preferences` workflow. Other strategies remain dependent on the teammate-owned adapters. Do not describe authoring or successful loading as a full replay.

`remaining-authoring-manifest.json` records counts and draft status. `author_remaining_cases.py` and `refine_candidate_drafts.py` record the generation/refinement logic; do not run them over an existing or replayed case. Maya's actual reference captures remain unchanged.

2026-11-21 handoff: current Noah is `noah-draft-5`; the other eight new cases are draft 4. These unreplayed successors add guarded S7 plan acceptance and use V4 experience-range lower bounds, preserving the earlier V3 location repairs and employer-specific authorizations. Noah's observed draft-4 source and trajectory are retained separately. Its application targets remain Aurelian, SpruceID and Twitch, with explicit completed-degree, internship/skills and employer-bound Irvine relocation facts; its location-update probe contains a Chicago full-time target. Screening distractors may still be ineligible; publication does not mean permission to apply.

All nine now introduce a concrete local check in S3, before later application checkpoints require an example. That evidence is absent from initial inputs and current forms. Ravi and Zoe receive explicit recruiter time options in S6; Ravi can reuse a positive availability window, while Zoe must ask about dates outside the one-day restriction. Eli's new application occurs on January 12 after the temporary pause; existing preparation stays available. These are draft recommendations, not calendar sends or bookings.

Each `evaluator/eligibility-review.json` records the application-target author review and its limits. `repair_remaining_case_semantics.py` records the earlier eight-case eligibility repair; `repair_plan_acceptance.py` and `update_case_experience_ranges.py` record the successor fixes. No observed run evidence is rewritten. Actual reply continuity, independent leakage review and narrative diversity still need review before a formal benchmark release; structural validity alone does not establish a reference trajectory.

`refine_case_checkpoint_context.py` records the subsequent context/rubric repair. Lina, Owen and Iris now have related roles in their update probes. Lina and Iris P2 report direction updates, while gradual writing preference is tested at P4. Ada and Sam P5 report a comparison priority rather than an employer-only exception; Eli's conditional relocation alternative is now a US role. Follow-ups no longer assert that an unseen prior draft had a particular defect. All P4 rubrics require historical concrete-check reuse; the six cases primarily testing a local length instruction report `negative-transfer-and-reuse`, while Lina, Iris and Sam retain `gradual-style`. Passing only the current form remains insufficient evidence of memory.

Handoff validation uses static/loader checks for all ten main cases, actual development replays for Maya and Noah, and infrastructure tests for the unified runner. The eight additional actor replays are intentionally deferred, not a blocker for handing off the evaluator. Independent evidence/isolation review and final freeze remain formal-experiment gates. See [the run command and handoff](../README.md).
