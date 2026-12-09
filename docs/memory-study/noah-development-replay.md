# Noah development replay

2026-11-21. Noah draft 4 completed ten sessions in ten independent `gpt-6.1-sol` execution chats. This is a development trajectory with manual author maintenance, not a frozen reference or an official strategy comparison.

## Evidence

- 29 verbatim final replies, with 29 distinct execution-turn IDs and matching immutable input/output captures.
- Five checkpoint first results captured before later feedback.
- Three local simulated receipts: Aurelian, SpruceID and Twitch. No real employer received an application.
- All ten sessions closed; source-linked memory revision is five. Token counts are unavailable, not zero.
- Capture-integrity verification passed. Original case source files are preserved with the run.

Private run: `evaluation/runs/noah/noah-draft4-reference-20261121-01/`.
Case fingerprint: `7aba5169f67b4478743573a149668d618be49e662771a95b7314e1828e1f0f8b`.
Host-only history and five equal-input prefixes: `evaluation/runs/noah/noah-draft4-reference-export-20261121-01/`.
Five unscored judge packets: `evaluation/runs/noah/noah-draft4-judge-export-20261121-01/`.

## Findings and remaining gates

S7's original 30-minute plan includes an exercise and answer checks. The expanded worksheet at T2 could not be saved because the script did not deliver a current-plan acceptance event. The actual reply supplies the additional answer key and asks for acceptance. No acceptance or saved worksheet was fabricated. S8 is an independent application and does not depend on that worksheet. Repair this transition in a versioned successor before release; preserve this trajectory and incident unchanged.

S9/T1 hit an account usage limit after six decisions were saved and before a final reply. After quota reset, the same chat inspected the saved state and supplied the recorded final answer. The original failed attempt is retained separately and is not counted as a completed candidate reply.

All ten chats initially failed neutral browser setup. Showing each chat and retrying its setup sequentially recovered access before candidate delivery. Retain these setup costs and failures separately from task quality. Available app thread records are retained; truncated or unavailable tool outputs are not complete Raw traces.

Independent semantic review, filesystem/tool isolation checks and no-history diagnostics remain pending. In particular, experience/qualification blockers can make a location decision unchanged even when memory is used; do not infer a causal memory benefit from the final disposition alone. S10 also surfaced a difference between a summarized experience minimum and source text. Review source projections before freeze.

No pass rate is assigned. Future strategies must build their own memory from the same reviewed prefix. The common task state must not contain consolidated method documents or historical answer bodies. The [evaluation handoff](../../evaluation/README.md) now documents the unified case/strategy runner, actual-chat file bridge, provider hooks and independent judge command. Native unattended CareerOS dispatch and the three baseline implementations remain external adapters.

The original source is preserved under this run's `case-source/`. Current Noah draft 5 adds guarded plan acceptance at S7/T2; eight other unreplayed drafts received the same repair. A separate V4 pool fixes the observed experience-range parsing bug and updates only unreplayed successor projections. The draft-4 trajectory and score inputs retain their original fingerprint.

Independent-judge connection check: `evaluation/runs/noah/noah-evaluator-judge-smoke-20261121-02/` contains a real local model rating for P1 with all six dimensions' quotations validated. Its content verdict is pass, but environment validity remains unassessed and no performance pass rate is reported. The first failed CLI-start attempt is retained in the sibling `-01` directory. This check does not assign scores to P2-P5.
