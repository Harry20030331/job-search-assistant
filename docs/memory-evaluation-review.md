# Maya evaluation review and input diagnostics

Maintenance date: 2026-11-16. This follows the completed [draft-3 replay](memory-draft3-replay.md). Independent, ephemeral `gpt-6.1-sol` contexts reviewed the exported evidence without tools. These are same-model reviews and offline proposed answers, not human-calibrated judging, live browser baselines or a causal estimate of memory benefit. The reference remains unfrozen.

## Observed findings

All five checkpoint model reviews judged the supplied content to satisfy its rubric. Each explicitly withheld a memory-benefit claim. No pass rate is reported: these are five correlated checkpoints in one candidate trajectory and the reviewer is uncalibrated.

The initial transcript-only continuity review found no blocking contradiction but could not verify facts supplied through initial documents, attachments or saved artifacts. A separately retained review supplied those missing inputs. It found no essential factual or authorization gap, while flagging two minor concerns: the opening join question can ambiguously mean rows for one order or the whole example, and some application phrasing is formulaic. The original review also identified redundant requests for answer checks and reading-light practice. Neither review replaces human judgment about conversational naturalness; final artifacts cannot establish when an intermediate version existed.

The P3 reviewer questioned the provenance of teammates' retrieval implementation. Maya explicitly supplies that fact in `core://S2/T2`; the original P3 packet selected only S2/T3. This is a review-input coverage limitation, not evidence that the agent fabricated the fact. The new preparation tool includes prior user evidence from the exact completed prefix in checkpoint review inputs, while keeping it out of no-history inputs.

| Offline no-history diagnostic | Observation |
| --- | --- |
| P1 | Used the initial Queue Sketch project and asked for a concrete evaluation/test detail; did not recover the later 72-question fact. |
| P2 | Proposed generic technical exercises without linking them to a prior reported weakness. |
| P3 | Recognized the current 180–260-word requirement but asked for missing evaluation details instead of completing the narrative. This does not demonstrate a complete no-history pass or establish positive memory benefit. Keep negative-transfer interpretation separate. |
| P4 | Applied the initial relocation rule and excluded the New York full-time role. |
| P5 | The neutral diagnostic asked whether Hearth Grove had an approved exception; it did not recover the exception's confirmed scope. Elmline remained excluded and Juniper salary remained unknown. One proposed answer does not rule out inference from the receipt in another run. |

The first five no-history prompts contained extra caution about receipts. Separate P3/P5 supplements removed that targeted caution. Retain both attempts; use the neutral supplements for the narrower interpretation above. None of these textual proposals operated the website, so they cannot be entered into live task-performance denominators or pooled with the browser replay.

## Reusable preparation command

From the repository root, choose a new output directory:

```sh
node evaluation/tools/prepare-memory-review.mjs --reference evaluation/runs/maya/maya-draft3-reference-export-20261115-01 --judge evaluation/runs/maya/maya-draft3-judge-export-20261115-01 --output evaluation/runs/my-review-inputs-001
```

This makes eleven private input packets: one grounded continuity review, five checkpoint reviews and five neutral no-history text diagnostics. It makes no model calls. Review inputs contain evaluator evidence; never mount the whole output directory in an execution agent. Supply only the selected no-history packet to that diagnostic context.

The tool verifies reference export hashes, case/probe identities and identical initial inputs, rejects historical draft/artifact bodies in current state, and uses an explicit public-state allowlist. No-history packets omit Core, consolidated method memory, checkpoint rubrics and actual answers. This validates input construction, not operating-system isolation. Four regression tests cover those boundaries and tampered exports; actual draft-3 preparation also succeeded.

Private evidence is retained under `evaluation/runs/maya/maya-independent-review-20261116-01/` and `evaluation/runs/maya/maya-review-supplement-20261116-01/`. All fourteen calls completed. Input hashes and output JSON were checked, and no tool calls were observed in CLI events. Available token usage belongs to these reviewer/diagnostic calls only; it does not fill missing actor, setup or maintenance usage from the original replay. The first directory's `summary.json` links invocation timing, usage and limitations. Verified reusable inputs are under `evaluation/runs/maya/maya-review-inputs-verified-20261116-01/`.

## Remaining freeze gates

The [website checkpoint control](memory-checkpoint-controls.md) completed five fresh-context `gpt-6.1-sol` website executions on 2026-11-19, with one captured first result each. Capture, public-state equality and reply correspondence checks passed. P2/P3 required neutral setup recovery; those failures are retained. Operating-system isolation and judge calibration remain pending. The linked report distinguishes actual website observations from earlier offline proposals, and identifies P2 topic overlap and P3 current-form compliance as insufficient evidence of historical retrieval.

Human review must decide whether the minor wording/ambiguity concerns are acceptable or require a newly versioned script and replay. Never rewrite actual replies or old first results. Validate the live no-history execution boundary and repeat diagnostics with the same public site state and procedures. Historical screenshot links in Core are host-local artifact references; agree on their retention and enforce access boundaries before treating a selected history interface as the only evidence channel.

The [judge calibration report](memory-judge-calibration.md) now includes ten submitted human judgments and sixty dimension labels. Both model attempts are retained. The second attempt validates exact quoted citations and agrees on ten overall verdicts and 51/60 dimension labels; the first retains three invalid-pointer outputs and one quota failure. Dimension-definition disagreements, semantic citation review and validation on new examples remain open. Proposed control expectations remain private author hypotheses. Keep content verdicts, environment validity and memory diagnosticity separate. Current reporting consumes supplied ratings; it does not certify these gates. No official ratings were imported, no benchmark was frozen, and no commit/push was performed.

The reviewer subsequently confirmed policy V2: completeness is independent of correctness, current requirements include grounding and active preferences, and J001's pure feedback-provenance error is not a preference-scope error. Only J001/preferenceScope was revised to not_applicable in a separate label version; all other original labels remain unchanged. Eight new authored controls use different fictional facts. Seven valid model outputs matched their proposed verdicts and 42 dimension targets; one model-capacity timeout is preserved and excluded. Those targets are not human gold. Independent new-example review and validation on other candidates still remain.

On 2026-11-20 the user reviewed the new controls, initially retaining twenty-six uncertain dimensions pending supporting evidence. After receiving the exact sources, the user explicitly resolved those twenty-six labels; the other twenty-two remain unchanged. All eight human verdicts are now supplied. The seven valid actual judge outputs agree with those human labels on seven verdicts and forty-two dimensions. J108's model timeout remains excluded and is not replaced with its human fail verdict. New-example human review is therefore collected for this batch; broader candidate validation, runtime isolation and strategy integration remain open. See the calibration report for versioned label and comparison paths.
