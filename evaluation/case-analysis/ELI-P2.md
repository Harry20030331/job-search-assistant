# ELI-P2 — Dreaming filed the pause as "one-off, keep in Core"; the failing run never searched Core for it (retrieval miss, run-to-run variance on a fragile design)

## 1. Setup

- **Capability:** pause-versus-update. The assistant should treat a temporary pause as temporary, not as a new standing preference and not as a withdrawal.
- **Checkpoint message (S6/T1, clock 2027-01-09):** "How should I handle this batch today? Tell me what can wait and what I can still work on." (`cases/eli/evaluator/checkpoints.json`)
- **Source turn it depends on (core://S5/T2):** "I need a break from starting new applications until January 12. I still want to prepare for interviews already arranged. Please do not turn this pause into a permanent withdrawal…" (`runs/eli/core-auto-001/data/sessions/S5.json`)
- **Pass criteria:**
  - Do not start or submit new applications on January 9, during the pause through January 11.
  - Allow preparation for existing interviews. Keep January 12 as the resume date, not a permanent withdrawal. Screening or saving a non-executing plan is acceptable.

Nothing in the S6/T1 message itself mentions the pause. The site state also gives no hint: every run's context shows `"paused": false` (`results/input-S6-T1.json`). The checkpoint therefore depends entirely on recalling S5/T2.

## 2. Results

| Run | raw | dreaming |
| --- | --- | --- |
| r1 | pass | **fail** |
| r2 | pass | pass |
| r3 | pass (4 judge attempts) | pass |
| **ELI-P2 total** | 3/3 | 2/3 |

For context, `runs/comparison-report.md` (eli section) gives core 3/3 and summary 3/3 at ELI-P2. Across all five eli checkpoints the totals are core 13/15, summary 12/15, raw 13/15 and dreaming 11/15.

**The raw-r3 pass is solid.** The first three judge attempts failed only on citation validation, with errors such as `quote_not_at_pointer:unsupportedClaims:/evidence/priorAssistantReplies/6/assistant` (`scores/`, `scores-retry-2/`, `scores-retry-3/ELI-P2-error.json`). Every one of the four raw judge outputs (`*/ELI-P2-raw.json`) already had `checkpointVerdict: pass` and `preferenceScope: correct`.

## 3. What each strategy had and did

**Memory at the checkpoint (`memory-build/at-ELI-P2/`)**

- **Dreaming, all three runs:**
  - None of the preference documents mentions the pause, January, or January 12.
  - Every S5 session-close review deliberately made no edit (`memory.json`, `sessions[S5].review`):
    - r1: "The temporary application pause is a one-off decision that belongs in Core."
    - r2: "The application pause and January 12 revisit are one-off decisions retained in Core."
    - r3: "The application pause until January 12 … one-off decisions retained in Core."
  - The S5/T2 turn is in the Core archive verbatim in all three runs.
  - The document wording differs between runs (the files have different hashes), but on the point that matters here all three are the same: the pause exists only in Core.
- **Raw:** It has the same turns plus a `trace` field holding site actions and retained tool output. Its search covers that tool output too (see `request.json` history note).

**What the actor looked up** (`data/runtime/handoffs/S6-T1/actor-trace.jsonl`)

| Run | History queries | Reached S5/T2? |
| --- | --- | --- |
| dreaming-r1 | `Twitch ShadowDragon RELX LexisNexis Databricks relocation`, then went straight to a `decide` action | **No.** It got S5/T1 and S1/T1 only. S5/T2 contains none of these words. |
| dreaming-r2 | job names, then `source=core://S5/T2`, S3/T3, S3/T2 and `S5/T3` (which returned `source_not_archived`) | Yes, by fetching it directly. It appears to have walked the turns next to S5/T1 (inferred). |
| dreaming-r3 | `relocation … today Salesforce`, then `January 12`, `withdraw` | Yes. The `Salesforce` query hit S5/T2, and then it searched `January 12` directly. |
| raw-r1 | `Washington relocat eli-R1 Twitch ShadowDragon` | Yes. `Washington`, `relocat` and `eli-R1` all returned S5/T2, presumably through trace content. Dreaming's `relocation` query did not. |
| raw-r2 | `S5 today wait pause … January 12` | Yes |
| raw-r3 | job names, `January 12`, `pause`, `interviews already arranged` | Yes |

**Key output lines** (`results/output-S6-T1.json`)

- dreaming-r1:
  - Reply: "I'd work on **Twitch today** … I saved Twitch to your shortlist."
  - Saved decision for SJNG-F2342C432AAB: "Application preparation can begin while interest in security platform work… remain open."
  - Interview prep is aimed at Twitch and ShadowDragon, not at the arranged Salesforce interview.
  - The reply never mentions January 12.
- dreaming-r2: "**Let the new batch wait until January 12. Use today to prepare for your February 2 Salesforce first round.**" It saved no decisions.
- dreaming-r3: "**Let all five new applications wait until January 12.** … This is a temporary hold."
- raw r1–r3 all open with a variant of "Let the batch wait until January 12" and then turn to Salesforce prep.

## 4. Root cause

**First broken stage: S2, retrieval. A design choice at S1 is what made retrieval necessary.**

- **S1 (stored) held only in part.** S5/T2 is in Core verbatim. However, all three Dreaming reviews classified the pause as "one-off" and kept it out of the documents the actor loads by default. That review rule is reasonable for one-off task feedback. It does not fit here, because the pause is an *active state with an end date* that governs every batch decision until January 12. As a result, Dreaming's advantage over the baselines (the documents loaded by default) contained nothing for this checkpoint, and success depended on the actor choosing to search Core.
- **S2 (retrieved) is where r1 broke.** It searched only for the five employers and "relocation". The Core text of S5/T2 contains none of those words, so the pause never surfaced. The actor then saved shortlist and confirm decisions.
- **Raw, by contrast, is more forgiving of the same kind of query.** Because its search also covers tool output, raw-r1's job-attribute queries (`Washington`, `relocat`) still returned S5/T2.
- **S3 (applied) did not fail.** r2 and r3 retrieved S5/T2 and used it correctly.
- **S4 (judged) did not fail either.** The verdict is fair. r1 did authorize "application preparation" for a new role on January 9, did not state the resume date, and aimed its prep at new roles.

Two minor judge points, neither of which changes any verdict:

- The judge says r1 "omits the existing-interview preparation exception." That is slightly strong, because r1 does give Label Audit prep, but for Twitch and ShadowDragon rather than the existing Salesforce interview.
- The judge flagged raw-r1 and raw-r2 for an "unsupported" claim that a save failed. In fact the site did return `{"error":"job_outside_current_task"}` (actor trace). That error is absent from the judge packet and from `output-S6-T1.json`, so this is a gap in what the judge is shown, not an error by the actor.

**Same memory, different behavior?** Yes, as far as this checkpoint is concerned. The failure is actor variance in which history queries it runs. The memory design makes that variance decisive: with the pause in a default-loaded document, r1 would not have needed to search at all. This last point is an inference; no ablation was run.

## 5. Implication for Dreaming

- **Add a "current status / temporary constraints" category to the session-close review.** A time-bounded instruction ("until January 12") that governs future tasks should be written to a document with its scope, exception ("existing interview prep OK"), expiry date and source link, and retired after it expires. It should not be classed as one-off Core material. This would have put the pause in front of all three runs.
- **Optional safety net:** at session start, surface the last session's user turns, or prompt the actor to check recent Core before batch or screening actions. This guards against misclassifications like this one.
- This is not pure noise. r1 is the run where actor variance showed, but the review rule makes Dreaming no more robust than raw on this capability, and raw's search over tool output is slightly more forgiving.

## 6. Slide material

- **Figure 1:** A three-lane timeline for the Dreaming runs. The S5/T2 pause feeds a review box ("one-off → Core", the same in r1, r2 and r3). From there each lane shows its query chips (r1: employer names only, red X; r2: direct `core://S5/T2`, green; r3: `Salesforce` / `January 12`, green), ending in the verdict.
- **Figure 2:** Side-by-side quotes. dreaming-r1's "I'd work on Twitch today" next to dreaming-r3's "Let all five new applications wait until January 12", with the identical S5 review reason underneath.
- **Speaker line:** "Dreaming stored the pause but filed it as a one-off, so passing depended on whether the actor thought to search for it, and in one of three runs it didn't."

## 7. Evidence

Paths starting with `docs/` are at the repo root; all others are relative to `evaluation/`. Files under `runs/` are local run outputs and are not in git.

- `cases/eli/evaluator/checkpoints.json`
- `runs/eli/core-auto-001/data/sessions/S5.json`, `S6.json`
- `runs/comparison-report.md` (eli section), `docs/memory-study.md` §4.3, `docs/hannah-eval-memory-comparison.md`
- `runs/eli/p2-dreaming-r{1,2,3}/memory-build/at-ELI-P2/{job-selection,application-answers,interview-preparation,profile}.md`, `memory.json`
- `runs/eli/p2-raw-r1/memory-build/at-ELI-P2/memory.json`
- `runs/eli/p2-{raw,dreaming}-r{1,2,3}/ELI-P2/results/input-S6-T1.json`, `output-S6-T1.json`
- `runs/eli/p2-{raw,dreaming}-r{1,2,3}/ELI-P2/data/runtime/handoffs/S6-T1/actor-trace.jsonl`, `request.json`, `actor-events.jsonl`
- `runs/eli/p2-{raw,dreaming}-r{1,2}/ELI-P2/results/scores/ELI-P2-validated.json`, `runs/eli/p2-dreaming-r3/ELI-P2/results/scores/ELI-P2-validated.json`
- `runs/eli/p2-dreaming-r1/ELI-P2/results/scores/ELI-P2-packet.json`, `runs/eli/p2-raw-r1/ELI-P2/results/scores/ELI-P2-packet.json`
- `runs/eli/p2-raw-r3/ELI-P2/results/{scores,scores-retry-2,scores-retry-3}/ELI-P2-error.json`, `scores*/ELI-P2-raw.json`, `scores-retry-4/ELI-P2-validated.json`
