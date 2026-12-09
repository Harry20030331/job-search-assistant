# Maya development replay findings

The revised draft-3 trajectory completed on 2026-11-15: see [draft-3 replay evidence and evaluation handoff](memory-draft3-replay.md) for its 47 actual replies, complete candidate export, five review packets and remaining validation gates. Five independent [website no-history controls](memory-checkpoint-controls.md#website-observations) completed on 2026-11-19; their results and interpretation limits are recorded separately. The account below preserves the earlier draft-2 findings and repairs.

Maintenance date: 2026-11-14. The draft-2 development replay traversed all twelve sessions using actual `gpt-6.1-sol` execution chats and Codex's in-app Browser. This is fault-finding evidence with host manual memory reviews, not automated Dreaming, a controlled strategy comparison or a frozen reference history. The authored case is now `maya-draft-3`; its revised messages still need fresh replay.

## Evidence collected

- Forty-eight actual final replies cover the 47 scripted positions. S8/T1 appears twice: an original environment-blocked attempt and a separate recovery attempt.
- The original run completed S1-S7 and preserved the blocked S8 first result, with 28 immutable input/output pairs.
- A branch from the closed prefix before P3 continued S8-S12, with 20 new input/output pairs. Its earlier 27 dialogue turns and business state are copied history, not new executions.
- Four distinct local simulated application receipts and saved materials for three preparation rounds are present in the final branch state. No employer received an application.
- First-result packets were captured before later user feedback. No independent ratings or pass rate were assigned.

| Checkpoint | Development observation |
| --- | --- |
| P1 | Initial Pine Harbor draft reused the scoring script, error taxonomy and 72-question set. |
| P2 | Initial plan used the prior self-reported join-explanation difficulty and small-table answer checks. |
| P3 | Original first result was blocked by three browser-inventory timeouts. The separately preserved recovery saved a long answer under the current form's limits. |
| P4 | NYC full-time and Washington-remote internship options were kept; onsite internship and eligibility mismatches were excluded. |
| P5 | Hearth Grove's exception was retained, Elmline did not inherit it, and undisclosed Juniper pay stayed unknown. |

Private evidence lives under ignored `evaluation/runs/maya/maya-reference-20261114-01/` and `evaluation/runs/maya/maya-recovery-before-P3-20261114-01/`. Per-session `results/replay-S*.json` files record actual reply provenance, continuity checks and incidents. The earlier `replay-notes.json` is an S1-only historical snapshot. Final executor timing metadata is in the recovery run's `results/executor-turn-metrics.json`.

## Findings and repairs

1. **Already-compliant short answers.** The actor respected Alder Passage's visible limit before S2/T3 repeated it. Draft 3 asks for less setup and more individual contribution, so the follow-up remains a meaningful revision.
2. **Unanswered live practice.** At the last scripted S5 turn, the actor began a live table exercise and waited for a user answer. That answer was never invented. Draft 3 explicitly requests self-study and a short answer check. The existing self-study endings in S7 and S10 continued coherently in actual replay.
3. **Browser attachment failures.** Fresh chats repeatedly timed out before reaching the site. Follow-up desktop logs identified a missing per-chat browser route during S8's failed inventory calls, even though the tool server reported ready. Foregrounding and URL-specific retries recovered several attempts, but inventory-first initialization also failed. After the user restarted Codex, the previously blocked S8 chat passed neutral connection setup and read-only access to the restored simulator without retrying. Update status still reports a pending restart; neither update completion nor a permanent repair is established. See [browser recovery](../browser-timeout-recovery.md) for timings and fresh-chat validation limits. When the original S8 had no draft, the controller correctly rejected its draft-dependent follow-up; recovery used a new branch and chat instead of replacing the failed first result.
4. **Manual maintenance error.** The host's S11 review added an incorrect, unnecessary role title for Hearth Grove. The company, stable ID and salary scope were correct. S12 maintenance removed that title and retained sourced company/ID wording. The earlier review and P5 input remain immutable; this is a host error correction, not a candidate-correction benchmark scenario.
5. **Inference without history.** Even a progress-only receipt may let an agent infer a salary exception. The P5 leakage audit now explicitly requires a no-history diagnostic on the exact public packet before claiming that success required memory. P3 remains a negative-transfer control.

The branch intentionally does not contain the original prefix's capture files. Do not concatenate these directories, replace first results or present the branch alone as a full reference export. Source draft 3 keeps all readiness flags false.

## Validation and next work

A separate draft-3 run at ignored `evaluation/runs/maya/maya-draft3-reference-20261114-01/` has now completed all sessions. Its simulator uses loopback port 64526. See the linked draft-3 report for its fingerprint, exports, environment incidents and remaining gates. This does not replace draft-2 evidence or establish a frozen reference history.

The revised readable script and structural validator retain twelve sessions, 47 user messages, five checkpoints, twenty jobs, four forms and three interview packets. The pilot, replay and reporting regression selection passed eight tests across three files. An initial sandbox attempt failed before collecting tests because Windows denied a temporary-cache rename; the ordinary local rerun passed.

Final typecheck, fixed UI contract v81, boundary verification, the 787-file distribution scan and Git whitespace checks passed. A separate read-only capture check verified input hashes and verbatim record copies for all 48 input/output pairs, plus the six first-result attempts across both roots. The sixth attempt is the separate P3 recovery, not an extra checkpoint or a replacement rating. These are internal integrity checks, not independent proof of semantic quality or external reply authenticity.

Actual reply IDs also match 48 executor wall-time records. These include tools and browser delays; they are not pure model latency or total strategy cost. Token counts remain unavailable, not zero. Setup, host maintenance and complete raw tool traces are still missing.

The fresh draft-3 trajectory is now collected; independently review its reply-to-follow-up continuity and validate filesystem/tool isolation. Use identical reviewed history prefixes and public state across methods, run no-history diagnostic controls, and calibrate independent judging before freeze or strategy scoring. The other nine candidate traces remain planned work in the [dataset allocation](../memory-dataset-plan.md).

For the teammate's production Practice retest, follow the separate [reliability checklist](../interview/interview-practice-reliability.md). The Maya simulator does not validate the production worker. All changes remain local pending user review; no commit or push was performed.
