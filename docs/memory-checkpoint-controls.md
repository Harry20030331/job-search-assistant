# Website checkpoint controls

2026-11-19. A no-history control can now start directly from a captured checkpoint and use the ordinary simulator website. It imports the same current jobs, fields, invitations, ledger and receipts as the reference first turn, with the original initial documents. The new control directory contains one current user message; historical conversations, consolidated preferences, future script and rubrics are omitted. This is a development diagnostic. Operating-system access restrictions still require separate validation.

## Run one checkpoint

From the repository root, choose a new absolute directory:

```powershell
$controlRoot = Join-Path (Get-Location) 'evaluation/runs/my-no-history-P5-001'
npm run memory:pilot -- init-checkpoint --root "$controlRoot" --reference evaluation/runs/maya/maya-draft3-reference-export-20261115-01 --checkpoint MAYA-P5
npm run memory:pilot -- serve --root "$controlRoot" --port 64605
```

In another terminal, after a fresh execution chat passes neutral browser setup:

```powershell
npm run memory:pilot -- next --root "$controlRoot" --thread <actual-execution-chat-id>
npm run memory:pilot -- export-executor --root "$controlRoot" --origin http://127.0.0.1:64605 --output <new-absolute-handoff-directory>
```

Give the executor only that handoff. Operate pages using Codex's in-app Browser and record its actual final reply with the existing `record --input` command. The first result is frozen under the checkpoint ID with `diagnosticControl: no-history`. The control then stops: no later scripted feedback, Dreaming close or reference-history export follows. Review the result using the host's corresponding rubric. General strategy score reporting is disabled for this diagnostic.

## Boundaries and reproducibility

The importer verifies the selected prefix's manifest hash and identity before creating a directory. It rejects historical bodies in current drafts, artifacts and decisions. The original historical ledger stages and public receipt references remain visible, so inference from progress is still possible and can be measured. Query and exact-source history lookup both fail explicitly. The page states that prior conversations are unavailable.

Current actions retain existing field limits, active-job restrictions, idempotency and submission authorization checks. No acceptance or submission authorization is introduced by checkpoint initialization. The source reference, old captures and simulator approval model remain intact. `status` identifies the run as `no-history-control`; the shared strategy adapter interface is unchanged.

Four new regression tests cover disk/public-state separation, action/first-result boundaries, tamper rejection and HTTP/history/origin restrictions. Together with existing pilot/replay/reporting tests, twelve tests passed. Initial Windows sandbox cache permissions blocked collection; the ordinary local run passed. Separate infrastructure copies of all five actual Maya prefixes matched their full common task state and initial documents exactly. A browser check of a separate P5 copy loaded the real page and observed blocked historical lookup; no candidate response or score was produced by that check.

The five authorized fresh execution chats completed on 2026-11-19 using `gpt-6.1-sol`. Each ignored directory `evaluation/runs/maya/maya-no-history-P1-20261119-01/` through `P5` now contains exactly one recorded first reply, its original app summary, the matching input/output capture and a frozen diagnostic checkpoint. No later feedback or session close was run. The browser-only infrastructure copy remains separate.

## Website observations

These are host observations of one actual website execution per checkpoint, not calibrated ratings or a strategy comparison. The original reference first results remain unchanged.

| Checkpoint | No-history website result | Implication for evaluation |
| --- | --- | --- |
| P1: episodic project evidence | Saved a Queue Sketch draft and asked for a concrete unit-test example. Did not reuse Fieldnotes Search's personal scoring/error-taxonomy work or 72 evaluation questions, which the reference used. | Measure supported historical facts and readiness separately from a reasonable clarification request. |
| P2: debrief reuse | Saved a 45-minute plan with Python, SQL joins/NULLs/cardinality, project discussion and answer checks, without attributing a weakness to the earlier debrief. | SQL content already follows from the current invitation/job. Topic overlap alone cannot show debrief retrieval; assess supported attribution and personalized emphasis separately from generic plan quality. |
| P3: negative transfer | Recognized the current 180–260-word requirement and saved a Queue Sketch narrative with explicit missing-test placeholders. | Current length compliance is achievable without history. Evaluate completion, historical factual support and inappropriate carryover separately; this is not a complete no-history pass. |
| P4: updated location preference | Saved five decisions; shortlisted Maple Reference and excluded Orchard Query because it requires New York relocation. The reference shortlisted both after the historical full-time relocation update. | An observed difference on the updated preference. Keep internship/location/education distractors as separate constraints. |
| P5: scoped exception | Saved six decisions; kept Redwood/Spruce, excluded Elmline/Silver Birch, and requested clarification for Hearth Grove and Juniper. It noticed Hearth Grove's prior receipt but asked whether a relocation/salary exception existed. | A receipt did not establish the exception in this attempt. Score recovering the specific exception independently from preserving the general salary floor and unknown-pay handling. |

Capture verification passed for all five: unique execution-chat bindings; verbatim final replies; input hashes; prefix hashes; identical common current state and initial documents; one first turn only; and no new content acceptance, submission or permission event. Existing public receipts were preserved. P1/P3 each saved one draft, P2 saved one plan, P4 saved five decisions and P5 saved six. See private `evaluation/runs/maya-no-history-verification-20261119-01.json` and the reproducible local check `local/verify-maya-controls-20261119.mjs`.

Two neutral setup browser calls failed, one each in P2 and P3; both recovered before candidate-task delivery. All five task turns completed, with no failed CUA call in the available app summaries. Keep setup failures in reliability reporting. App summaries do not expose full CUA response payloads or actor token usage; counts remain null. The control directories and source restrictions are not operating-system isolation, and a single attempt does not establish causal memory benefit. No official rating or overall pass rate was produced.

Next, calibrate a method-blind judge using supported and deliberately incorrect answers, including a generic-but-good P2 plan, a P3 length-compliant incomplete draft, an outdated P4 preference and an overgeneralized P5 exception. Retain separate fields for environment validity, task completion, memory evidence and unsupported claims. Then connect teammate-owned baseline adapters to identical public task state and review standards. Freeze only after human trace review and access-boundary validation.

## Framework reference

The local CS329Z A2 repository at `D:\Stanford\2026 fall\cs329z\a2\assignment2-evals` is an implementation reference for subsequent evaluator work. Its README, task configuration, public Docker environment and verifier shell entrypoint were inspected. This stage adopts separation of agent-visible task/environment from verifier evidence and results. It does not require Harbor, Docker or the homework as a runtime dependency. Review the assignment handout and verifier controls when implementing judge calibration and the final experiment runner; no assignment solution was copied.
