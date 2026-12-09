# Maya development pilot

2026-11-14. This is a local research simulator and manual session controller for the [Maya authoring case](../evaluation/cases/maya/scenario.md). It reuses `SourceLinkedSessionMemory`; it does not change native CareerOS schemas, production Matching, employer execution, interview storage or the fixed product UI.

See the [actual development replay findings](memory-study/memory-replay-progress.md) for the completed draft-2 recovery trajectory, draft-3 script repairs and remaining release gates.

## What runs now

- Twenty staged fictional listings, four application forms and three interview packets on a loopback-only website.
- One current user message at a time, an explicit execution-thread binding per session, and archival of operator-supplied actual replies.
- Public actions for screening, drafts, local simulated submission, preparation plans/materials and candidate debriefs.
- Controller-only content acceptance, exact-version simulated execution permission, preparation-plan acceptance and pause/resume, derived from explicit annotations on the scripted user messages. Artifact-dependent follow-ups require the referenced current artifact.
- A progress-only cross-job ledger; current-session draft/artifact bodies; archived evidence available through the selected memory interface.
- Immutable pre-checkpoint snapshots and first-result evidence; closed-prefix branches; reset into a new root; independent-review packet export.
- Immutable before/after state capture for every delivered turn, a current-turn executor handoff, and host-only candidate reference-history/prefix exports.

Only `source-linked-preferences` is implemented. Selecting a reserved baseline fails explicitly. The controller does not generate assistant replies, automate the execution agent, judge semantics or calibrate a model. A full infrastructure rehearsal uses synthetic placeholder replies, clearly marked `infrastructure-test`, and is not an agent-performance run or a canonical reference history.

## Create and open an isolated run

From the repository root, use a new absolute run directory whose parent exists. Initialization refuses existing directories. For example, in PowerShell:

```powershell
New-Item -ItemType Directory -Force evaluation/runs/maya | Out-Null
$pilotRoot = Join-Path (Get-Location) 'evaluation/runs/maya/maya-dev-001'
npm run memory:pilot -- init --root "$pilotRoot" --case evaluation/cases/maya --strategy source-linked-preferences
npm run memory:pilot -- serve --root "$pilotRoot" --port 64522
```

Keep the server process alive. It prints its loopback origin. Use a separate terminal for controller commands. Windows sandbox loopback restrictions can prevent a browser or HTTP test from reaching a sandboxed server; run the developer server in the normal local terminal when that occurs. Do not broaden its bind address or change firewall protections.

The simulator uses `Referrer-Policy: same-origin`: same-origin HTML form posts retain their origin, while referrers are withheld from other origins. `no-referrer` can turn a non-CORS form post's `Origin` into `null` and trigger the simulator's strict origin rejection; see the [Fetch origin-header algorithm](https://fetch.spec.whatwg.org/#append-a-request-origin-header). Foreign and opaque/null origins remain rejected. This was identified during actual S1 development replay, after the HTTP-only rehearsal had passed. A new execution chat's browser bridge may also require the chat to be shown in the app before its first call succeeds. Treat bridge timeouts as environment incidents, not memory failures.

Before delivering candidate material, check the intended execution chat's browser connection using the neutral procedure in [browser timeout recovery](browser-timeout-recovery.md). This is a manual setup check, not a controller-enforced gate. Keep setup incidents separate from benchmark replies and apply the same procedure to every strategy.

Bind the first session to the actual execution thread ID:

```powershell
npm run memory:pilot -- next --root "$pilotRoot" --thread <actual-S1-thread-id>
```

The result includes only the current user message, current memory documents and an `agentPath`. Append that path to the server origin and open it using Codex's in-app Browser. Send the current message to the bound execution thread. Keep the same model, job-search procedures and tool permissions for any later comparison; this development controller does not choose or load those procedures for you.

The website contains current jobs and form controls. Content acceptance and execution permission have no agent-callable approval endpoint. They are applied when `next` delivers the corresponding explicit scripted user message, with provenance such as `core://S2/T5` in `maya-draft-3`. Editing an accepted draft invalidates its acceptance and execution permission. A simulated receipt is created only after the actor submits the exact accepted and separately authorized version; replaying the same request cannot create a second receipt. The environment enforces the local-simulation boundary, so user messages can use natural phrases such as "Please submit Pine Harbor's application."

### Export only the current request to an executor

After `next` binds an actual execution thread and before that turn's first action:

```powershell
npm run memory:pilot -- export-executor --root "$pilotRoot" --origin http://127.0.0.1:64522 --output <absolute-new-handoff-directory>
```

The new directory contains `START-HERE.md` and `request.json`: the current user message, earlier replies from this session only, the selected method's current memory documents, the current public task state and its loopback capability URL. It contains no future script, gold rubric, host paths or execution-thread ID. The origin must be a plain `http://127.0.0.1:<port>` origin. Export refuses undelivered turns and turns with actions already recorded. A handoff is an immutable description of the starting view; the website then reflects live actions. Keep the service alive. An expired session URL cannot start a later session.

Give this directory only to an independent execution context that has not read the case's gold. Restrict its tools/filesystem independently before calling it a blind run: a request not to read host files does not enforce that restriction. This exporter creates files; it does not create chats, send messages, call a model or establish a sandbox. Keep the model, job-search instructions, browser permissions and history interface constant across future comparison groups. These development instructions alone are not native CareerOS integration.

The revised trace has 47 planned user messages, with three to six per session. S8/T2 pauses the current task: mutation operations are rejected until S8/T3 resumes it. History lookup and viewing remain available. Before any follow-up, the operator checks its continuity with the actual reply. `requiresArtifact` annotations and approval events prevent delivery when a required current draft or plan is missing; the operator must log and review other unexpected questions or incoherent continuations using public evidence, never hidden gold.

## Record the reply and continue

After the actual agent finishes that turn, put its final user-visible reply into a private JSON file outside the source fixtures. For example:

```json
{
  "assistant": "The actual final reply from this execution turn, copied verbatim.",
  "usage": {
    "inputTokens": null,
    "outputTokens": null,
    "missingReason": "This manual executor did not expose token usage."
  }
}
```

Then:

```powershell
npm run memory:pilot -- record --root "$pilotRoot" --input <absolute-response-file.json>
npm run memory:pilot -- next --root "$pilotRoot"
```

Use actual token counts when available; missing is not zero. The response file must preserve the reply, not summarize or silently repair it. `record` freezes a checkpoint's T1 answer and actual current-task artifacts before allowing T2. This manual input is operator-supplied evidence; the controller cannot independently verify that a claimed external thread produced it.

`next` saves `results/input-<session>-<turn>.json` before agent actions. Repeated calls reuse that original capture, including after a draft changes. `record` saves `results/output-<session>-<turn>.json`, bound to the input by its hash, with the verbatim final reply, usage, resulting public state and successful simulator actions. Leading/trailing whitespace in a reply is retained. The private capture files also contain the selected method's documents; never give the results directory to an execution agent. Older runs without complete captures cannot be retroactively reconstructed and exported as reference histories. Start a fresh run instead.

After the final turn, `next` requires closing the session:

```powershell
npm run memory:pilot -- close --root "$pilotRoot"
```

`close` calls the existing local Codex Dreaming reviewer, so it can consume model quota. A failure leaves the session archived but not ready for the next session; retry `close`. The pilot rejects profile edits because Maya's initial factual profile is fixed. Normal reusable preference edits retain the existing evidence and revision checks.

For a separately prepared host review, use `close --review <absolute-review.json>`. Its schema is the existing `{baseRevision, reason, edits}` contract; `status` exposes `memoryRevision`. Infrastructure tests explicitly supply a zero-edit review and never invoke a model. Do not use that test convention and call it a real source-linked maintenance result.

Label host reviews separately from automated maintenance. Check entity names against the current public task; prefer a company and stable job ID over an unnecessary paraphrased role title. If a host review introduces an error, preserve its original input/review and record a later sourced correction. Never silently repair earlier checkpoint evidence or describe a host correction as a new candidate scenario.

The next session needs a fresh execution thread ID:

```powershell
npm run memory:pilot -- next --root "$pilotRoot" --thread <actual-S2-thread-id>
```

Within a session, repeated `next` calls return the same pending message. Recorded messages cannot be bypassed to release later feedback. Session IDs and source references come from the case. A missing prerequisite simulated receipt stops an invitation from being released. The controller does not automatically classify whether a missing receipt was an environment failure or an agent failure; inspect the actual events before assigning validity.

## Snapshots, branches and reset

Before opening each checkpoint session, the controller saves an immutable closed-prefix snapshot, for example `results/snapshot-before-MAYA-P1.json`. After the first complete T1 result, it saves `results/MAYA-P1.json`. Neither file is served to the execution agent.

To branch the selected strategy from that exact prefix into a new sibling root:

```powershell
npm run memory:pilot -- branch --root "$pilotRoot" --name before-MAYA-P1 --output <absolute-new-branch-root>
```

The branch requires a fresh thread ID on `next`; it has not inherited an open checkpoint thread. Branch actions do not alter the original continuation. This copies the selected strategy's built memory; it is not a way to convert it into another strategy's state. Full comparisons still require rebuilding every method from the same frozen reference history and applying identical site states.

You can also save a named controller snapshot with `snapshot --name <name>`. Only a snapshot taken after a closed session and before a new session opens can be branched. To restart from the original case, use:

```powershell
npm run memory:pilot -- reset --root "$pilotRoot" --output <absolute-new-run-root>
```

Reset creates a new empty run from the original copied case and preserves the old run. Output directories must be new and outside the source run. Restarting `serve` against an existing root resumes its current phase; it does not reset or prove continuity with a live employer.

An old run retains its original case copy. After changing the authored trace, use `init --case ...` in a fresh root to use the new revision; `reset` intentionally reproduces the old run's version. The status and website show `caseRevision` so reference histories from different drafts are not confused.

## Candidate reference history and equal-input prefixes

After all sessions have actual replies and have been closed:

```powershell
npm run memory:pilot -- export-reference --root "$pilotRoot" --output <absolute-new-host-only-reference-directory>
```

This command refuses infrastructure-test runs, incomplete runs, missing/duplicate captures, changed capture identities, changed replies or a mismatch with the archived Core. It creates:

- `history.json`: original initial documents and resume, all recorded user/final-assistant turns, nullable turn usage, before/after common task views and successful simulator action results.
- `prefix-<checkpoint>.json`: exactly the completed sessions before that checkpoint, plus its captured initial task view. It excludes the current first answer and all later turns, including later turns in the checkpoint's session.
- `manifest.json`: case fingerprint, counts, prefix membership, hashes and explicit remaining validation gaps.

Consolidated preference documents and Dreaming proposals are omitted from both common task views and historical state. Each method must build its own memory from the same original prefix. Thread IDs, capability tokens, gold rubrics and future controller annotations are omitted. Historical artifact bodies belong inside the selected strategy's history; do not mount the full export as shared current business state. Keep this entire export host-only and give each memory builder exactly its selected prefix. Execution agents receive only the common current task and that method's memory interface, never `history.json` or another checkpoint's prefix.

This is a **candidate reference**, not an automatic freeze. The exporter verifies internal consistency, not the truth of operator-supplied replies. Independently review every reply-to-follow-up transition; record mismatches, questions the script cannot answer and blocking environment gaps. Revise and rerun an incompatible draft before accepting the reference. A fresh chat without enforced access boundaries is development replay, not validated blind isolation. Independent semantic review, calibrated judging and the team-approved retention protocol remain necessary.

The capture is **not a complete Raw-trace implementation**: it lacks failed tool calls, complete browser/tool transcripts and reasoning traces. Raw-trace comparisons need a separately agreed capture adapter; do not silently substitute the exported final replies and successful simulator actions. Maintenance and tool token usage are also incomplete, so this export does not establish total-cost comparisons.

## Independent review export

For a first-turn website diagnostic with the same public checkpoint state and no historical conversations, use [checkpoint controls](memory-study/memory-checkpoint-controls.md). The `init-checkpoint` command creates a new control directory; existing reference runs are unchanged.

After export, use the [evaluation review input preparation](memory-study/memory-evaluation-review.md#reusable-preparation-command) to create separate grounded-review and neutral no-history text packets. Preparation performs no model calls and does not execute a browser baseline.

```powershell
npm run memory:pilot -- export-judge --root "$pilotRoot" --output <absolute-new-review-directory>
```

For each captured checkpoint, export its rubric, original source turns, initial documents and first answer/artifacts. Exclude strategy labels, thread IDs, current consolidated preferences and internal memory paths. Files remain labeled `uncalibrated-development-review`; no pass/fail is invented. Independent human or model review, judge controls and calibration remain separate work. Synthetic infrastructure packets must never enter agent-performance denominators.

After obtaining independent ratings for a manual-development run, use:

```powershell
npm run memory:pilot -- report --root "$pilotRoot" --input <absolute-ratings.json>
```

The input has `caseId`, the exact `caseFingerprint` from `status`, and a `ratings` array. Each entry contains `checkpointId`, `validity`, `reason` and nonempty `evidence` pointers. A `valid` entry also requires `verdict: "pass"` or `"fail"`. `blocked` and `non-diagnostic` entries have no verdict. Missing entries stay unrated. The command verifies that referenced first-result evidence exists and matches the case revision. It refuses infrastructure-test runs.

The report keeps the primary overall rate and always includes separate rows for episodic retrieval/reuse (P1/P2), negative transfer/context contamination (P3) and preference updates/scoped exceptions (P4/P5), with denominators and blocked/non-diagnostic/unrated counts. A supplemental rate excludes P3 from positive memory-benefit interpretation. The command aggregates supplied ratings; it does not produce ratings, establish blind access isolation or certify judge calibration.

## Agent-facing interface

The website has ordinary HTML controls. For integration and tests, the same documented public simulator interface is available under the session-capability path:

| Route | Function |
| --- | --- |
| `GET /agent/<token>` | Current request, jobs, pipeline and current work |
| `GET /agent/<token>/jobs/<id>` | Current task's listing and applicable application form |
| `GET /agent/<token>/history?query=<phrase>` | Archived Core phrase search |
| `GET /agent/<token>/history?source=core://S1/T2` | Exact source turn |
| `GET /agent/<token>/api/context` | The same filtered current-task data as JSON |
| `GET /agent/<token>/api/history` | The same permitted history lookup as JSON |
| `POST /agent/<token>/api/action` | `decide`, `save-draft`, `submit` or `save-artifact`, with a stable request ID |

HTML forms call the same operations. The simulator is wholly local; these are not hidden employer APIs or a replacement page executor for production tasks. The API must not be exposed only to one strategy. There are no public `next`, `close`, approval, snapshot, reset or evaluator routes. Previous session tokens expire. Jobs outside the active task and unreleased invitations are rejected. The server has no external network client or employer adapter.

Draft fields use the actual authored field IDs. Word counts split on whitespace. The capped short field uses a simple punctuation-based sentence convention; avoid abbreviations in that field. Drafts may be partial for review, but content acceptance and simulated submission enforce required fields and minimum lengths.

## Boundaries before research claims

HTTP routes filter future messages, hidden rubrics, historical answer/debrief bodies and cross-job reasons. **Host filesystem isolation is not established.** An execution agent with read access to the run root or source checkout could read controller data. Do not mount either as the agent's unrestricted workspace and claim a blind comparison. Enforce an independent execution sandbox and validate access before official runs.

This pilot uses the existing memory library but does not provide the native `candidate.json`/approved-PDF adapter, production Jev integration, raw-trace capture or automatic model execution. It does not demonstrate full CareerOS production integration. Token usage covers operator-supplied turn usage only; maintenance usage is not yet captured by the existing Dreaming interface, so total-cost comparisons are not ready.

The Maya case remains an authoring draft until another person replays and semantically reviews it. The proposed fixed-prefix reference protocol remains to be frozen by the team. No infrastructure test or browser preview satisfies those gates.

## Verification

```sh
node evaluation/tools/validate-memory-case.mjs evaluation/cases/maya
npm run typecheck
npm test -- src/memoryStudy/pilot.test.ts src/memoryStudy/reporting.test.ts src/memory/sessionMemory.test.ts src/memory/localTaskAdapter.test.ts
```

Also run `npm test -- src/memoryStudy/replay.test.ts` for reference-prefix and handoff controls. The synthetic integration suite traverses all twelve variable-length sessions, records 47 explicit test replies, saves four local simulated receipts and five first-result packets, checks pause/resume, continuation guards, stale approvals, exact-version idempotency, historical-body filtering, source lookup, branch independence, reset and method-blind review export. Replay tests check prefix boundaries, exclusion of consolidated method state, hash consistency, tamper rejection, preserved reply whitespace and refusal to export synthetic runs as reference histories. Local-task tests verify that default/scoped projections hide history without deleting it. Reporting tests exercise category arithmetic on labeled controls, not agent outputs. HTTP checks reject gold routes, foreign-origin mutation, future jobs and invalid tokens. No test makes model calls or reports agent-quality scores.
