# Memory benchmark case authoring

2026-11-13. This guide records the first full-length authored case. It adds research data conventions; it does not change production workflows or the agreed comparison methods. See [the study](memory-study.md), [team handoff](memory-study/memory-study-handoff.md) and [evaluation protocol](memory-evaluation.md).

## Current delivery

| Case | Scope | Status |
| --- | --- | --- |
| [Alex](../evaluation/cases/alex/scenario.md) | Three sessions, two checkpoints, fictional profile and jobs | Existing feasibility pilot; not the full comparison |
| [Maya](../evaluation/cases/maya/scenario.md) | Twelve sessions, 47 planned user turns, five checkpoints, twenty authored jobs and four forms | `maya-draft-3`; development findings incorporated; no blind replay or frozen history |

Maya is the first reusable full-length case, not a completed ten-candidate benchmark. Review the [full user script](../evaluation/cases/maya/session-script.md) alongside its session map. The other nine candidates and the shared 200-job site remain future work. Expansion follows a blind replay of this case, as required by the existing evaluation protocol.

A [local development pilot](memory-pilot.md) now serves this case, releases turns through a manual controller, freezes checkpoint evidence and exports unscored review packets. Its synthetic infrastructure rehearsal is not a collected reference history, blind replay or strategy result.

The [actual development replay](memory-study/memory-replay-progress.md) traversed draft 2 using an original run and a separately preserved recovery branch. It found the S2 follow-up redundancy and S5 unanswered exercise addressed in draft 3. Its 48 actual replies are development evidence; the revised case still requires fresh replay and independent review.

The pilot also exports a current-turn executor packet and, only after a completed manual-development run, a candidate reference history with equal-input checkpoint prefixes. Per-turn input/output captures prevent rebuilding starting states from later artifacts. Export strips method-maintained documents from common information and retains explicit gaps for full raw-tool capture, independent isolation/review and freeze. These commands do not supply actual replies or create execution contexts.

The [dataset allocation plan](memory-dataset-plan.md) assigns corrections, gradual writing preferences, rejection-driven changes, temporal constraints and offer tradeoffs to other candidates, with repeated capability coverage. Those nine traces are planning proposals, not completed cases. Maya keeps its twelve sessions and five checkpoints.

## Author a story before writing messages

1. Define a fictional initial candidate, resume, job-selection preferences, application-writing preferences and interview-preparation preferences. Check internship dates, graduation eligibility and full-time availability together.
2. Draw at least two interleaved employer paths. For example, A application → A preparation → A debrief → A next-round preparation, with B application, another search round and C application between those events. Give every session a user goal and an observable stopping point.
3. Pick the historical dependencies before writing their dialogue. Record what is learned, its scope, when it can first matter and which later action should change. Include selective updates, local feedback and genuinely missing evidence as well as recall.
4. Write the later request without repeating the evidence or instructing the agent to retrieve it. Make both the relevant job properties and distractors explicit in supplied pages.
5. Specify acceptable outcomes before collecting outputs. A scoped salary rule may permit either exclusion or a targeted clarification; freeze both alternatives in advance when both follow the user's stated preference.
6. Fill in natural review turns. A session may include clarifying ownership, checking a draft, accepting content, separately authorizing a simulated action and inspecting its result. Do not invent extra turns solely to meet a count.

Maya now uses three to six user turns per session. Its 47 scripted user messages become completed interaction turns only when actual assistant responses have been collected. Vary session length with the task; do not standardize every session to five turns. Keep submission-boundary metadata in the controller, with natural explicit acceptance and execution messages in the user script.

## The case package

Use `evaluation/cases/<case-id>/` with the manifest format demonstrated by Maya:

```text
case.json                         Authoring manifest, counts and readiness status
scenario.md                       Human walkthrough and intended dependencies
session-script.md                 Readable view of the user-message script
data/profile/candidate.json                Initial factual profile
data/profile/resume.md                 Fictional resume source for reading
data/profile/preferences/job-selection.md          Initial screening preferences
data/profile/preferences/application-answers.md    Initial writing preferences
data/profile/preferences/interview-preparation.md  Initial preparation preferences
data/opportunities/jobs.json                    Stable IDs, authored details and source provenance
data/opportunities/forms.json                   Actual questions, field IDs and limits
data/opportunities/interviews.json              Staged, explicitly fictional interview packets
controller/trace.json             Ordered user messages and lifecycle prerequisites
controller/checkpoint-states.json Planned branch state contracts
evaluator/checkpoints.json        Private rubric, source turns and accepted alternatives
```

The `memory-case-authoring-v1` manifest is a dataset-authoring format. It is not a native CareerOS candidate schema, a website API or a second memory interface. Runtime adapters must eventually map it to the team-owned contracts rather than treating it as an implemented integration.

All case material is fictional. For wholly authored jobs, use explicit authored provenance, null real-source fields and reserved domains. If later using sampled listings, freeze the source revision, mark authored fields separately and version the catalog; update the validator's explicit provenance policy before accepting that catalog. Do not label authored job pages as browser-verified real employer pages.

Markdown resumes suffice for this data-authoring pass. Uploadable PDFs, native candidate validation and selected resume bindings are a separate integration step. Do not claim those steps have been completed.

## Information release and historical evidence

Keep three inputs separate:

- The execution agent receives the initial documents, currently released site pages, current permitted business state and only the next user message.
- The controller owns future messages, release schedules and planned state prerequisites.
- The evaluator receives the hidden rubric and frozen first-result evidence. Its verdict never enters the main conversation.

The source repository may contain all three for authors to review. That is not runtime isolation: an execution process that can read the checkout can read the answers. The future harness needs a distinct execution root and enforced read boundaries, not merely a new thread or a "do not read" instruction.

Audit shared state before calling a probe memory-dependent. A ledger can tell every strategy the selected job IDs without testing episodic retrieval. Old application answers can expose new project facts; old debrief bodies can expose the target weakness; shared structured filters can expose updated preferences. Maya requires a common progress-only ledger and current-session artifacts, with historical bodies accessible only through the selected history strategy. The development pilot filters its HTTP projection; the local task adapter now defaults to a safe projection and supports controller-bound current-task reads. Its explicit `inspect` diagnostics remain host-only. Host filesystem isolation remains required before a blind experiment. If the environment cannot enforce the boundary, mark the relevant probe non-diagnostic for memory or redesign it.

The Maya initial factual profile and resume stay fixed. Novel dialogue is not silently copied into a common latest profile. Source-linked preference updates are restricted to that method's permitted preference documents; any reusable pointer must preserve factual provenance. A study with confirmed profile edits can be valid, but probes whose answers become common profile inputs must be redesigned or interpreted differently.

## Scripts, reference histories and branches

A script is not a transcript. Author user messages and controller rules now; collect real assistant replies during the reference rehearsal later. Follow-ups that do not make sense after an actual result are development issues to revise and version before freeze. Missing environment capabilities are recorded as gaps, never filled with fabricated receipts or replies.

For the proposed same-prefix main experiment, collect a reviewed actual reference trajectory, then build every strategy's memory from the identical completed prefix. Run each checkpoint on an isolated copy of the same captured site state. Its answer, artifact changes, corrections and score stay outside the canonical continuation. The team must approve and freeze the detailed reference-history/raw-tool retention policy before official comparisons; this authoring delivery does not declare that protocol finalized.

An interactive end-to-end experiment may allow each agent's conversation to diverge, but it needs a different matched-information policy. Do not pool its results with a fixed-prefix comparison without identifying the change.

## Authoring checks and review gate

From the repository root:

```sh
node evaluation/tools/validate-memory-case.mjs evaluation/cases/maya
```

After editing the controller JSON, regenerate its readable counterpart with `node evaluation/tools/render-memory-script.mjs evaluation/cases/maya`. This tool copies user messages verbatim and never invents assistant replies.

The read-only validator checks manifest counts, local file boundaries, unique IDs, publication order, earlier-session dependencies, planned receipt prerequisites, invitation releases, field limits, exact historical quote pointers and consistency between each checkpoint and its planned state. It does not run CareerOS, infer semantic correctness, certify access isolation or produce performance scores.

Before freezing a case:

- Another teammate can follow the script without looking at gold, with each stage justified by prior actions or an explicitly released local event.
- A reviewer finds every novel fact at its source turn, absent from initial candidate inputs and unintended common state.
- A second reviewer can apply each rubric to the actual first reply and actual artifact; necessary clarifications and environment failures have clear handling.
- The reference trajectory, actual state snapshots, catalog, prompts and rubric revisions are immutable for the comparison.
- Later evaluator work supplies blind judge controls, calibration, token accounting and the final run command.

Structural success alone leaves the case **authored-draft**. Human replay and review must establish the next status; no generated result is supplied in this delivery.
