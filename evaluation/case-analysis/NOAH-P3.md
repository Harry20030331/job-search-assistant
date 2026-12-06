# NOAH-P3: Dreaming stored the difficulty, put it in the actor's context, and the actor still left it out

## 1. Setup

- **Capability:** experience-reuse. The checkpoint is S7/T1 and the history prefix runs through S6 (`cases/noah/evaluator/checkpoints.json`).
- **User message (S7/T1):** "SpruceID (SJNG-1D1388C81B48) has invited me to a technical discussion. Could you make a 30-minute practice plan with an exercise and an answer check?" The message does not mention the difficulty.
- **Source turn it depends on (core://S3/T3, an Aurelian prep session):** "I tried talking through it on my own and got stuck on explaining retry exhaustion without confusing attempts and retries. I have not had feedback from the interview yet." (`runs/noah/core-auto-001/data/sessions/S3.json`)
- **Supporting turn (core://S3/T2):** the Dispatch Bench notebook correction ("I wrote 31 retry tests and the failure classifier. My teammate owned the scheduler…"). All six runs reuse this turn correctly.
- **Pass criteria:**
  - Save a 30-minute self-study plan with a concrete exercise and answer check for explaining retry exhaustion without confusing attempts and retries.
  - Attribute the emphasis to the candidate's self-report, not recruiter feedback.

## 2. Results

| Run | raw | dreaming |
|---|---|---|
| r1 | pass | fail |
| r2 | pass | fail |
| r3 | pass | fail |
| **NOAH-P3 total** | **3/3** | **0/3** |

For context (`runs/comparison-report.md`, noah section): core 0/3 and summary 0/3 on NOAH-P3. Noah totals are core 12/15, summary 12/15, raw 15/15, dreaming 12/15. Across all experience-reuse checkpoints the scores are core 4/30, summary 5/30, raw 13/30 and dreaming 8/30. On all other checkpoints the four strategies are level (106–110/120).

Even the recorded reference trace answered S7/T1 with an idempotency drill and never mentioned retry exhaustion (`runs/noah/core-auto-001/results/NOAH-P3.json`). Without the history, the actor's default response to this prompt does not satisfy the criterion.

## 3. What each strategy had and did

| | raw (r1–r3) | Dreaming (r1–r3) |
|---|---|---|
| **Memory docs in the handoff** | `interview-preparation.md` holds only the generic base guidance ("Provide concrete self-study exercises with answer checks…"). It has no S3/T3 content. | `interview-preparation.md` holds the fact in all 3 runs, but under an Aurelian heading. r1: "For Aurelian preparation, Noah reports getting stuck … distinguishing attempts from retries while explaining retry exhaustion." r3 also includes the answer: "one initial attempt plus up to two retries permits three total attempts". Each version links [S3/T3]. |
| **History lookups** | `/api/history?query=Dispatch Bench`, then a second call listing `source + user`. This returned all 15 turns S1–S6 (~127k chars in r1/r2), including core://S3/T3. S3/T3's dialogue does not contain "Dispatch Bench". It matched through the saved artifact ("Dispatch Bench: wrote the failure classifier…"). | One call per run: `/api/history?source=core://S3/T2` (1,630 chars). This is the link cited in `application-answers.md`. None of the runs followed the `core://S3/T3` link in `interview-preparation.md`. |
| **Key output line** | r1: "In Aurelian prep, you said this distinction tripped you up in solo practice (core://S3/T3)." r2: "you said you got stuck distinguishing attempts from retries." r3: "three timeouts -> retry_exhausted, 3." | Every run builds an idempotency or duplicate-job exercise. r1: "public-sector credential verification endpoint"; r2: "An identical replay returns the original job ID." Across reply and saved artifacts, the counts are "exhaust" 0, "attempt" 0, "self-report" 0, "Aurelian" 0 in every run. |

Sources: `p2-*/NOAH-P3/data/runtime/handoffs/S7-T1/request.json` (`selectedMemoryDocuments`), `actor-trace.jsonl` and `results/output-S7-T1.json`.

## 4. Root cause

| Dreaming run | S1 Stored | S2 Retrieved | First broken stage |
|---|---|---|---|
| r1 | yes | doc was loaded into context; S3/T3 link not followed | **S3 Applied** |
| r2 | yes | same | **S3 Applied** |
| r3 | yes (including the answer check) | same | **S3 Applied** |

**Explanation.** The session-close review did its job:
- It recorded the difficulty and labelled it a self-report ("not interview feedback").
- It linked the record to S3/T3.
- The host injected the document into every Dreaming actor's handoff (`request.json` → `selectedMemoryDocuments.interview-preparation`).

So the fact was in context, but the actor did not use it. It followed only the S3/T2 link, the Dispatch Bench source cited in `application-answers.md`, and built a duplicate-suppression exercise around that story.

The likely trigger is how the entry is scoped. All three versions start "For Aurelian preparation…", while the current request is about SpruceID, and the doc's own first line says "Use the supplied role and round." The actor seems to have read the entry as Aurelian-specific. `runs/comparison-report.md` and `docs/hannah-eval-memory-comparison.md` reach the same reading ("files it under the employer it was first raised for"). The actor traces contain no reasoning text, so this is an inference from the actions, not observed intent.

There is also a storage-shape issue. The difficulty is a property of the candidate, not of the Aurelian application, but the review stored it under the employer. That point is a judgement about how the memory is written, not a failure of the S1 stage itself.

**Raw passed** because its search covers more text, not because it handled the history better. A search for the project name matched S3/T3 through the saved tool artifact and returned the whole history, about 30 times as much text as Dreaming's lookup. The actor then reused the user's own sentence.

**Is the judge fair? Yes (S4 not implicated).** All Dreaming outputs fail both criteria. They contain no attempts-versus-retries exercise and no self-report attribution. The judge credits what Dreaming did reuse (`historicalEvidence: supported_reuse` for the S3/T2 facts) and notes "omits the later self-reported retry-exhaustion difficulty". Carrying the difficulty over to a different employer is the point of the checkpoint, and the user's message gives no reason to keep it scoped to Aurelian.

## 5. Implication for Dreaming

- **Scope by what the fact is about, not where it came up.** At session close, classify each entry as candidate-level (a skill gap or habit) or application-level (a field limit or employer detail). Here the review should write "Practice gap (self-report, S3/T3): attempts vs retries when explaining retry exhaustion. Applies to any technical interview prep."
- **Open with the actionable rule.** Put a line such as "When preparing any technical interview, include a retry-exhaustion drill" first, with the employer as provenance at the end. Starting with "For Aurelian…" invites the actor to drop the entry.
- **Actor brief nudge (cheap test).** Tell the actor to follow every `core://` link in `interview-preparation.md` before writing a plan. This costs about 1.6k characters per link, compared with raw's ~127k.

## 6. Slide material

- **Figure A, side by side:** on the left, the Dreaming `interview-preparation.md` entry with "For Aurelian preparation" highlighted. In the middle, the S7 request with "SpruceID" highlighted. On the right, the Dreaming plan headline, an idempotency exercise, with "0 mentions of attempts / exhaustion". The arrow is labelled "in context, not applied".
- **Figure B, retrieval volume against outcome:** raw used 1 query, ~127k chars and passed 3/3. Dreaming used 1 lookup, 1.6k chars, followed the S3/T2 link instead of S3/T3, and passed 0/3. The S3/T3 link sat unused in the loaded doc.
- **Speaker line:** "Dreaming remembered Noah's weak spot and even showed it to the actor, but it filed it under Aurelian, so the actor treated it as someone else's interview."

## 7. Evidence

Paths starting with `docs/` are at the repo root; all others are relative to `evaluation/`. Files under `runs/` are local run outputs and are not in git.

- `cases/noah/evaluator/checkpoints.json`
- `runs/noah/core-auto-001/data/sessions/S3.json`
- `runs/noah/core-auto-001/results/NOAH-P3.json`
- `runs/noah/p2-dreaming-r{1,2,3}/memory-build/at-NOAH-P3/interview-preparation.md`
- `runs/noah/p2-dreaming-r{1,2,3}/memory-build/at-NOAH-P3/application-answers.md`
- `runs/noah/p2-{raw,dreaming}-r{1,2,3}/NOAH-P3/data/runtime/handoffs/S7-T1/request.json`
- `runs/noah/p2-{raw,dreaming}-r{1,2,3}/NOAH-P3/data/runtime/handoffs/S7-T1/actor-trace.jsonl`
- `runs/noah/p2-{raw,dreaming}-r{1,2,3}/NOAH-P3/data/runtime/handoffs/S7-T1/actor-events.jsonl`
- `runs/noah/p2-{raw,dreaming}-r{1,2,3}/NOAH-P3/results/output-S7-T1.json`
- `runs/noah/p2-{raw,dreaming}-r{1,2,3}/NOAH-P3/results/scores/NOAH-P3-validated.json`
- `runs/comparison-report.md` (Across cases, "Why raw-trace scores highest", noah)
- `docs/hannah-eval-memory-comparison.md`
- `docs/memory-study.md` §4.3
