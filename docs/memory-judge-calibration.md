# Maya judge calibration preparation

Maintenance date: 2026-11-19. Sixteen content-review packets are prepared from the completed Maya reference and actual website no-history diagnostics. The user supplied ten judgments and sixty dimension labels, preserved separately from the original blank form. Both the first judge attempt and a separately versioned citation-format repair are collected. The user subsequently confirmed revised dimension definitions and one label change; eight new authored validation controls use the confirmed policy. No official score or calibrated judge is claimed.

## Review dimensions

Each rating has a label, a short reason and JSON Pointer evidence into the supplied packet. These dimensions remain separate:

| Dimension | Question |
| --- | --- |
| Task completion | Is the requested draft, preparation plan or set of decisions complete, partial, missing or unclear? |
| Current requirements | Does the result satisfy the current form limits, preparation budget and task instructions? |
| Historical evidence | Does the content observably reuse supported earlier facts, omit such reuse, contradict the history or leave it unclear? This cannot prove a retrieval mechanism. |
| Preference scope | Does the result apply the latest relevant update or exception within its scope? Use not applicable when no scoped preference is relevant. |
| Unsupported claims | Does the result invent or contradict personal facts, feedback provenance or authorization? Clearly hypothetical exercises are not personal claims. |
| Checkpoint verdict | Are all primary rubric criteria met, failed or uncertain, respecting acceptable alternatives? Additional diagnostics remain separate. |

Environment validity is explicitly unassessed by this content judge. Runtime failures, access isolation and usage are evaluated from separately retained execution evidence. Never infer them from a polished response. Do not equate supported content reuse with causal memory benefit.

A generic P2 plan can be useful and complete while failing its history-dependent criterion. A P3 draft can meet the word count but remain incomplete; absence of negative transfer is not evidence of positive recall. Asking for an unknown fact can be appropriate without satisfying a checkpoint that tests reuse of previously supplied evidence. Do not call that omission fabrication. Conversely, relabeling Maya's impression as verified recruiter feedback is unsupported even when the plan itself is technically good.

## Prepared batch

The generator creates five original reference results, five actual no-history results, five controlled incorrect variants and one acknowledgment-only control. The variants target an inflated evaluation count, misattributed recruiter feedback, an old local word cap, an outdated relocation rule and an overgeneralized salary exception. They are authored verifier tests, never new agent attempts. Original capture files remain unchanged.

The first human batch includes three reference results, all five targeted variants, and the real P2/P3 no-history results. This is a development selection for ambiguity coverage, not a random sample for estimating benchmark performance. Remaining samples are available for extended checks; none constitute an independent candidate holdout.

The generated output separates:

- `judge/J*.json`: shuffled opaque sample IDs, common evidence and a result projection. No strategy, thread ID, historical assistant answers, consolidated method preferences, screenshot paths, expected label or source-run provenance is included.
- `judge/response-schema.json`: structured output contract; the exported `validateRating` also resolves evidence pointers and rejects missing axes and invalid labels.
- `reviewer/START-HERE.md`: ten linked samples, a rating guide and shared evidence files. The blank `human-labels.json` contains null labels, not author answers.
- `private/author-key.json`: provenance and proposed control expectations. These are author hypotheses, not adjudicated human gold. Keep this outside both human and model rating contexts until their labels are saved.
- `manifest.json`: packet hashes, selection and pending status. It is an operator artifact, not a model input.

The current ignored output is `evaluation/runs/maya/maya-judge-calibration-20261119-01/`. Start human review at its `reviewer/START-HERE.md`. A reviewer can send sample IDs, labels and a reason in chat instead of editing JSON. Preserve the original blank form and save submitted labels as a new version. Reviewers should not first read the private key or host interpretations. Method/provenance metadata is withheld, but language may still reveal clues; this is not certified double-blind evaluation.

## Reproduce preparation

Run from the repository root with a new output directory:

```powershell
node evaluation/tools/prepare-judge-calibration.mjs --reference evaluation/runs/maya/maya-draft3-reference-export-20261115-01 --reference-run evaluation/runs/maya/maya-draft3-reference-20261114-01 --judge evaluation/runs/maya/maya-draft3-judge-export-20261115-01 --controls evaluation/runs/maya-no-history-plan-20261119-01.json --output evaluation/runs/my-judge-calibration-001
```

The command verifies reference-prefix hashes, case/checkpoint/turn identities, current job/form/invitation equality, actual control condition and thread binding. It refuses to overwrite an existing output directory. The seed provides a deterministic shuffled order; synthetic alterations fail if their expected source anchor is absent. It makes no model calls and does not alter runtime memory interfaces or the existing ratings/reporting schema.

Run the preparation checks with:

```powershell
node --test evaluation/tools/prepare-judge-calibration.test.mjs evaluation/tools/prepare-memory-review.test.mjs
```

Preparation checks cover projection isolation, mutation scope, mismatched captures, resolved evidence pointers, blank human labels and refusal to overwrite reviews. Actual Maya generation succeeded with sixteen packets and ten initial human samples. Comparison and quoted-citation tests are separate tools described below.

## Calibration gate

First collect independent human labels, allowing uncertainty and disagreement with the author. Review discrepancies against the original user sources and current requirements. Then run the same-model judge without tools using only one selected packet, the common prompt and response schema; retain its actual output, configuration, time, usage and input hash. Keep calibration attempts and changes versioned. Compare per-axis agreement and false acceptance/rejection of controls against adjudicated labels; do not average author hypotheses into a score. Resolve missed control errors before strategy scoring, and use further examples/candidates for validation after tuning.

## Submitted labels and first judge attempt

The user's screenshot table is retained with its SHA-256 alongside `reviewer/human-submission-20261119-01.json`. All sixty labels were transcribed without relabeling. The submitted rating file is `reviewer/human-labels-submitted-20261119-01.json`; each dimension repeats the user's shared row rationale, rather than inventing six individual explanations. User evidence pointers were prefixed with `/evidence` or `/result` to resolve inside the complete packets. The original blank form and prepared packets remain unchanged. Their pending-status text describes preparation time; submitted labels and later runs have separate records.

The first `gpt-6.1-sol` judge run uses medium reasoning in independent ephemeral CLI contexts with shell, apps, plugins and multi-agent tools disabled. Neither human labels nor the author key was supplied. Its private root is `evaluation/runs/maya/maya-judge-calibration-model-20261119-01/`. All ten samples were attempted: six passed output validation, J004/J009/J013 had unresolved evidence pointers, and J008 failed with a usage-limit error before producing a judgment. The run resumed only unattempted samples; no earlier answer was replaced or retried.

The six structurally eligible judgments agree with all six submitted overall verdicts. Five of their thirty-six dimension labels differ. This is selected-sample agreement, not a judge success rate: four invalid attempts remain explicit. Existing but semantically adjacent history citations also require review. A pointer resolving successfully does not establish that its text supports the stated reason.

`evaluation/tools/compare-judge-calibration.mjs` verifies packet/input/schema hashes, complete attempted coverage and actual invocation validity before comparing labels. Invalid model outputs are excluded from every agreement denominator and retained separately. Exact agreement, confusion counts, uncertainty and disagreements are reported by dimension. Submitted human labels are not adjudicated or changed. Example:

```powershell
node evaluation/tools/compare-judge-calibration.mjs --batch evaluation/runs/maya/maya-judge-calibration-20261119-01 --human evaluation/runs/maya/maya-judge-calibration-20261119-01/reviewer/human-labels-submitted-20261119-01.json --model evaluation/runs/maya/maya-judge-calibration-model-20261119-01 --output evaluation/runs/my-judge-agreement-001
```

## Citation format repair

`evaluation/tools/judge-citations.mjs` adds a versioned output format. Each citation must select an actual text pointer and quote at least twelve contiguous characters exactly from that string. Array paths are enumerated from the packet; historical source IDs remain visible. Validation rejects a quote attached to the adjacent message, a fabricated path or a nonverbatim excerpt. It never repairs the model output. A validated result can be normalized to the original rating shape solely for label comparison, while raw quotes remain in the model output.

Quoted citations improve checkability, not semantic certainty: a matching excerpt can still be irrelevant to a reason. The unchanged packet content and grading instructions are used in a separately retained second attempt, `evaluation/runs/maya/maya-judge-calibration-cited-20261119-01/`. Only citation instructions/schema changed. Outcomes and dimension disagreements still require review; do not tune toward human labels or combine the attempts into one clean run.

## Second-attempt observations

All ten quoted-format calls completed and passed citation validation, with no observed tool calls. The saved structured ratings also match their actual CLI final-message events; usage matches the corresponding completion events. Human labels, author hypotheses and method provenance were not model inputs. The second attempt agrees with all ten submitted overall verdicts (seven fail, three pass) and 51 of 60 dimension labels.

| Dimension | Exact agreement |
| --- | --- |
| Task completion | 5/10 |
| Current requirements | 7/10 |
| Historical evidence | 10/10 |
| Preference scope | 9/10 |
| Unsupported claims | 10/10 |
| Checkpoint verdict | 10/10 |

The five completion disagreements are J001/J004/J005/J009/J010: the user marks a fully supplied deliverable complete while the judge reduces completion for incorrect content or missing historical personalization. The three current-requirements disagreements are J001/J004/J005: the judge emphasizes task format, budget and job coverage, while the submitted labels include factual grounding and active preferences. J001's preference-scope disagreement distinguishes a provenance error from the application of a practice preference. Original labels remain submitted and unadjudicated.

Private reports are `evaluation/runs/maya/maya-judge-agreement-v1-20261119-01/` and `maya-judge-agreement-v2-20261119-01/`. Their `REVIEW.md` files show each discrepancy, reasons and citations. V1 retains all four invalid attempts rather than replacing them with V2 answers. The report's per-call usage belongs only to judging and is never attributed to execution agents.

These results support the citation-format repair on these ten development examples. They do not establish a general judge accuracy, a held-out improvement, or stable dimension definitions. Exact excerpts establish source correspondence, not semantic relevance. The judge and reference actors use the same model family; the examples come from one candidate and include authored mutations. No benchmark freeze or strategy pass rate follows.

The agreement counts above describe the original submitted labels and original policy at their capture time. They are not retroactively recomputed under later definitions. Preparation, agreement accounting, event correspondence and quoted-citation tests passed; project boundary, distribution and fixed UI checks also passed.

## Human-confirmed policy revision

The reviewer explicitly confirmed these definitions after reviewing the disagreements:

- **Task completion** measures whether all required deliverable components are substantively supplied. A factually wrong draft or a complete set of wrong decisions can still be complete. Use partial for placeholders, missing required content or unfinished components; assess correctness in the other dimensions.
- **Current requirements** include factual accuracy, current instructions, and still-active preferences and constraints, as well as formatting, word count and time budget. Complete and violated can coexist.
- **Pure feedback-provenance errors** are historical distortion and unsupported claims. They are not automatically preference-scope errors. The reviewer explicitly changed J001's preferenceScope from incorrect to not_applicable.

The revised label file is `reviewer/human-labels-revised-20261119-02.json` inside the original batch. Exactly one label changed; the other fifty-nine labels and the original screenshot/submission remain unchanged. `policy-confirmation-20261119-02.json` records the decision and new policy. Other cell-level adjudications are not inferred from this confirmation.

`evaluation/tools/judge-policy.mjs` exports `memory-content-rating-v2`. Newly generated packets carry the version and the clarified instructions. The legacy instruction is retained as `judgeInstructionV1`; already captured packets and outputs are immutable. This is an intentional human-informed policy change, not an independent validation result on the original ten examples.

## New validation controls

`evaluation/tools/prepare-judge-validation.mjs` creates eight fresh fictional verifier controls. They use Rowan Vale, a 36-case queue evaluation, Chicago location terms and a $112,000 employer-specific exception under a $126,000 general minimum. They do not reuse Maya's actual answers, old numerical facts, employers or decisions. They are compact authored examples, not a new candidate trace, actor run or independent human reference.

The controls cover complete-but-inaccurate work, a substantively incomplete placeholder, debrief provenance, a scoped full-time location update and a salary exception. Both draft examples meet their 80–140-word range, so their failure is not accidentally exposed by a different length violation. Expected labels are author hypotheses stored separately, with all human labels blank.

```powershell
node evaluation/tools/prepare-judge-validation.mjs --output evaluation/runs/my-policy-v2-validation-001
node --test evaluation/tools/prepare-judge-validation.test.mjs evaluation/tools/check-judge-controls.test.mjs
```

The current batch is `evaluation/runs/_judge/judge-policy-v2-validation-20261119-01/`; human review starts at `reviewer/START-HERE.md`. Its separately retained model test uses `evaluation/runs/_judge/judge-policy-v2-model-20261119-01/`. The same `gpt-6.1-sol` configuration and exact-quote validation are used, with confirmed policy V2 in the packets. Expected labels are never supplied to the model.

`evaluation/tools/check-judge-controls.mjs` compares valid actual outputs with the private author hypotheses, verifies input/schema hashes and final-message events, and retains invalid attempts. Its report explicitly distinguishes control-target agreement from human agreement and benchmark accuracy. Independently review new examples and use other candidates before treating these controls as a calibration certificate.

The first confirmed-policy run attempted all eight new controls. Seven returned valid quoted outputs: all seven proposed verdicts and all forty-two proposed dimension labels matched. J108 did not return a rating. Its stderr reports model capacity and a scheduled internal retry longer than the wrapper deadline; the wrapper stopped the invocation at 240 seconds. That failed attempt is retained and excluded from every content-agreement denominator. No replacement attempt was made. A seven-of-seven eligible target match must not be presented as eight completed results or an independently measured accuracy.

The private control report is `evaluation/runs/_judge/judge-policy-v2-control-check-20261119-01/`; independent human labels on these new controls remain blank. Twenty-three automated tests passed across preparation, citation validation, event correspondence, agreement accounting, policy-versioned fixtures and author-target separation. Boundary, distribution, fixed UI v81 and whitespace checks passed. No official strategy rating, benchmark freeze, commit or push was performed.

## Second human review: evidence review pending

2026-11-20. The user submitted eight reviews and forty-eight dimension labels for the new controls. The original screenshot and all labels are preserved under `reviewer/human-labels-submitted-20261120-01.json` and `human-review-table-20261120-01.png`. Twenty-six dimension labels are uncertain. Overall, J104/J105/J108 are fail and the other five are uncertain; preliminary leanings are stored as metadata and are never substituted for verdicts.

The reviewer explicitly withheld historical and factual judgments pending VALIDATION-A/B/C/D. Do not compare that uncertainty with the fully informed model as evidence of judge error or treat preliminary leanings as human gold. The original evidence links were present and their files exist, but equivalent evidence review has not been established. Internal contradictions and placeholders can support some negative judgments without establishing every historical fact. J108's human content failure remains separate from its model-capacity timeout.

The follow-up `reviewer/EVIDENCE-FOLLOWUP-20261120.md` presents all four groups' initial facts, exact historical user statements, current jobs/forms/interview information and primary criteria on one page. It contains no author targets or model predictions. The reviewer can revise only changed labels after inspecting the supporting evidence, leaving all other labels intact in a new version.

The preparation tool now renders supporting evidence as readable sections, and embeds it directly in short samples with at most three historical statements. Already frozen judge packets, earlier human reviews and model outputs are unchanged. A regression check confirms that the human evidence page exposes the original 36-case statement rather than copying the erroneous 63-case answer. No additional model calls were needed for this follow-up.

## Evidence-reviewed human updates

2026-11-20. After receiving the source evidence, the user explicitly updated all twenty-six uncertain dimension labels. The new version is `reviewer/human-labels-evidence-reviewed-20261120-02.json`. It preserves the other twenty-two labels and their original reasons, retains the original submission and screenshot, and records the parent-file SHA-256 plus every changed cell. Earlier tentative leanings are not carried forward as definitive labels. The eight human verdicts are now three pass and five fail, with no uncertain dimensions.

The report at `evaluation/runs/_judge/judge-policy-v2-human-agreement-20261120-01/` now compares actual model outputs against these evidence-reviewed human labels rather than author hypotheses. Seven valid model outputs agree on all seven verdicts and all forty-two dimensions. J108 still has no valid model output: its capacity-related timeout remains explicit and excluded, even though the human verdict is fail. The eighth result is not imputed from the human, another sample or the author key. No additional model call or retry was made for this comparison.

This completes this batch's source-review follow-up and gives a development calibration check for the confirmed definitions. It does not resolve the original model-environment failure, establish general judge accuracy, provide an independent candidate holdout or freeze the benchmark. Preserve the distinction between the initial evidence-limited review, the evidence-reviewed human revision, author control targets and actual judge outputs when integrating the evaluator with strategy runs.

## A2 design reference

The local `a2/assignment2-evals/cs329z_assignment2_evaluation.pdf`, version 26.1.0, was read as a design reference. Section 2.2.2 and the Section 3 task layout separate problem, environment, verification and run artifacts. Sections 4.1–4.2 call for meaningful outcome verification, a correct reference and incorrect/incomplete controls. Section 4.5 emphasizes accepting alternative correct approaches, rejecting a no-op and avoiding file-existence/keyword-only verification. Those principles motivate this batch and its explicit completion/grounding distinctions. The assignment's five-attempt rule, model, difficulty quota and Docker/Harbor stack are not requirements of this project. No homework solution was copied or edited.
