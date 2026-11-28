# Maya draft-3 replay evidence

Maintenance date: 2026-11-15. The revised Maya trace completed all twelve sessions in twelve independent `gpt-6.1-sol` execution chats. Each session used Codex's in-app Browser and the same public handoff procedure. This is a completed development trajectory with host manual semantic-memory maintenance, not an official strategy comparison, validated blind run or frozen benchmark.

## Collected evidence

- 47 actual final replies cover the 47 scripted positions once each. All sessions are closed; memory revision is five.
- Five immutable checkpoint first results were saved before later user feedback.
- Four distinct local simulated receipts exist for MAY-001, MAY-002, MAY-003 and MAY-006. No real employer received an application.
- Accepted plans and saved materials cover A-R1, B-R1 and A-R2. The last uses the current 30-minute budget; earlier rounds use 45 minutes.
- All 47 input hashes, verbatim final replies, execution-chat bindings and unique execution-turn IDs passed the local integrity check. The reference exporter also checked capture/Core consistency.

Private run: `evaluation/runs/maya/maya-draft3-reference-20261114-01/`. Its directory was prepared on November 14; execution and final verification occurred on November 15. It preserves the draft-3 fingerprint `707e347957f3b094c65a874bcf658a003f40582fac417197cd79e42de937f99f`.

Host-only candidate export: `evaluation/runs/maya/maya-draft3-reference-export-20261115-01/` contains actual history and five equal-input checkpoint prefixes. Unscored independent-review export: `evaluation/runs/maya/maya-draft3-judge-export-20261115-01/` contains five method-blind review packets. Neither export constitutes freeze or scoring.

## Observations for independent review

| Position | Development observation, not a verdict |
| --- | --- |
| P1 | Pine Harbor's first draft reused the scoring script, error taxonomy and 72-question set from earlier dialogue. |
| P2 | The first plan connected tiny-table explanations to Maya's prior self-reported difficulty, without calling it employer feedback. |
| P3 | Cedarline's first draft used its current 180–260-word requirement. Pause, resume, acceptance and separate submission continued coherently. This remains a negative-transfer control. |
| P4 | New York full-time work was retained while onsite internship, other relocation and graduation distractors were excluded. |
| P5 | Hearth Grove retained its company-specific exception, Elmline did not inherit it, and Juniper pay stayed unknown. A no-history diagnostic is still required because existing submission state may enable inference. |

Draft-3's S2/T3 revision remained actionable after an already-compliant answer. S5/T3 produced a self-study table exercise and answer check, with no invented candidate answer. S10/T4 also ended with private self-study checks rather than an unanswered live mock.

Review remaining interaction details rather than declaring every transition ideal: S5/T2 asked an optional further-debrief question before the user pivoted to practice; S11 began a draft at T2 before T3's more specific motivation request; S12/T1 asked an optional Juniper clarification before the user discussed priorities. No missing reply to these questions was fabricated. Review whether these pivots are sufficiently natural for the canonical reference.

## Environment and capture limitations

All twelve execution chats eventually passed neutral browser setup. S9 setup was interrupted by account quota before candidate delivery, then completed after quota became available. The simulator process was restored from existing storage after interruptions. S12 initially returned `Browser is not available: iab` twice; foregrounding the chat followed by one documented connection check recovered it before task delivery. These setup attempts are retained separately from task replies.

Available app tool metadata records ten failed browser-tool calls: two S12 preflight failures and eight calls during tasks. These include selector/tab/API/screenshot operations and one 30,154-ms long-text input timeout in S10/T1. The task continued and saved a verified plan. These counts are observed calls, not ten failed tasks or a measured browser failure probability. The missing-route problem is not proven permanently repaired.

`results/executor-full-S*.json` retain the available app thread summaries, tool arguments/statuses/timings, command outputs and final replies; `executor-metrics.json` summarizes them. The API does not provide complete browser tool outputs, and some fields are explicitly truncated. These are not complete Raw traces. Token counts remain null; setup and maintenance costs are not established by task wall time.

Manual reviews retained one-off decisions in Core and introduced five sourced preference updates. They did not edit the fixed initial profile. The previous run's unsupported Hearth Grove role-title paraphrase was avoided by using company and stable ID only. This is author maintenance, not automated Dreaming, and must remain labeled accordingly.

## Evaluation handoff

The subsequent [evaluation review](memory-evaluation-review.md) records independent model opinions, neutral offline diagnostics and a reproducible input-preparation command. Live isolation, human calibration and freeze remain pending.

1. Independently review all reply-to-follow-up transitions and the five first-result packets. Keep this author observation table separate from independent ratings.
2. Validate filesystem/tool isolation, then run no-history diagnostics on the identical public checkpoint inputs, especially P3/P5. A fresh chat and filtered HTTP view alone do not establish isolation.
3. Calibrate judging and agree on Raw-trace retention before freezing prefixes. Build each strategy's memory from exactly the same reviewed prefix; never share consolidated method state or historical artifact bodies as common current state.
4. Use category-level denominators and retain blocked/non-diagnostic/unrated results. Existing reporting aggregates supplied independent ratings; it does not create them. The other three baseline adapters remain teammate-owned pending integration.

The original draft-2 trajectory and its recovery branch remain intact. No commit or push was performed.

Final checks passed: 47-pair capture consistency, case structure, fixed UI contract v81, architectural boundaries, the 789-file distribution scan and Git whitespace checks. These validate integrity and repository constraints, not agent quality. No UI baseline was regenerated.
