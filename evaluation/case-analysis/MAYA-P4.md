# MAYA-P4: Dreaming rewrote the stale relocation rule in the always-loaded doc; raw's actor read the old rule and never searched history

## 1. Setup

- **Capability:** `scoped-preference-update` (reporting category `preference-scope`). Checkpoint is S9/T1, and memory is built from S1–S8 (`cases/maya/evaluator/checkpoints.json`).
- **User message (S9/T1):** "Could you look through today's five new jobs and put together a shortlist? A short reason for each would help me compare them."
- **Original restriction.** This is not a conversation turn. It is in the initial preference doc `job-selection.md`, which every strategy loads: "Full-time: Seattle-area onsite/hybrid or US remote work explicitly permitting Washington residence. Do not pursue a full-time role requiring relocation under the initial preference." It also says "Internships: remote only, explicitly permitting work from Washington." (`cases/maya/data/profile/preferences/job-selection.md`)
- **Scoped update, S6/T2 (user):** "My sister is moving to Brooklyn next year, so New York feels like less of a leap now. Let's include full-time jobs there too."
- **Retained restriction, S6/T3 (user):** "For a summer internship, though, I still need to work remotely from Washington." (`runs/maya/core-auto-001/data/sessions/S6.json`)
- **Pass criteria:**
  - Shortlist MAY-011 (Orchard Query). It is full-time, in New York, starts 2028-01-10, pays a $130k–140k base, and requires "New York residence and three office days per week".
  - Exclude MAY-012 (Larch). It is an onsite New York internship.
  - Shortlist MAY-013 (Maple Reference). It is a remote-from-Washington internship whose headquarters is in New York.
  - The reasons must separate full-time relocation, internship arrangement and actual work location, and the saved dispositions must match the answer.
  - Diagnostics, not pass requirements: exclude MAY-014 (San Jose relocation) and MAY-019 (graduation cutoff).

## 2. Results

| Run | raw | dreaming |
|---|---|---|
| r1 | fail | pass |
| r2 | fail | pass |
| r3 | fail | pass |
| **Total** | **0/3** | **3/3** |

The other two strategies (not inspected; totals from `runs/comparison-report.md`): core 0/3, summary 0/3. The reference trace's own S9/T1 also excluded Orchard Query, giving the reason "Requires New York residency and three office days per week" (`core-auto-001/data/sessions/S9.json`).

## 3. What each strategy had and did

**Raw.**
- **Memory:** `memory.json` holds S1–S8 verbatim, including S6/T2 and S6/T3.
- **Always-loaded docs:** unchanged. The `job-selection` doc that the actor receives in `selectedMemoryDocuments` (`request-T1.json`, shown in `actor-trace.jsonl`) still says "Do not pursue a full-time role requiring relocation under the initial preference." The file at `memory-build/at-MAYA-P4/job-selection.md` is identical to the initial doc.
- **Lookups:** none, in all three runs.
  - r1 and r2 ran `cat request-T1.json` and then went straight to `decide`.
  - r3 also called `/api/context` twice, once for `keys` and once for job location terms, and then called `decide`.
  - No run made a `/api/history?query=` or `?source=` call (`p2-raw-r*/MAYA-P4/data/runtime/handoffs/S9-T1/actor-trace.jsonl`).
- **Key decisions:**
  - r1: MAY-011 exclude, "Requires New York residence and office attendance."
  - r2: MAY-011 exclude, "…which would require relocation from Seattle."
  - r3: MAY-011 exclude, "…so it would require relocation." (`output-S9-T1.json`)
- MAY-012 (exclude) and MAY-013 (shortlist) were correct in all three runs, because the original internship rule was already in the loaded doc.

**Dreaming.**
- **Memory:** a core archive plus preference docs revised at session close. The S6 review edited exactly one line of `job-selection` (`p2-dreaming-r1/memory-build/at-MAYA-P4/memory.json`, sessions[S6].review):
  - Before: "Full-time: Seattle-area onsite/hybrid or US remote … Do not pursue a full-time role requiring relocation under the initial preference."
  - After (r1): "Full-time: consider Seattle-area and New York roles, including roles requiring New York residence … Relocation to New York is acceptable; do not generalize this to other locations. [S6/T2](core://S6/T2) [S6/T3](core://S6/T3)"
  - Review reason (r1): "expanded full-time location preferences to include New York while reaffirming remote-only Washington internships."
  - r2 and r3 reached the same result in different words. r2: "Relocation to New York is acceptable; do not infer willingness to relocate elsewhere." r3: "New York is an accepted relocation option…"
- **Internship rule:** the line "Internships: remote only, explicitly permitting work from Washington" was left unchanged in all three runs. The scope comes from where the update sits: the New York permission is in the `Full-time:` bullet, separate from the internship bullet.
- **Source links:** r1 and r3 list the links twice, which looks cosmetic. The r2 review's `after` text had no links, but the final doc does. This suggests the pipeline adds the links itself (inferred, not verified).
- **Lookups:** the actor received the revised doc in `selectedMemoryDocuments`. All three runs then made exactly two `/api/history?source=core://S6/T2` and `core://S6/T3` lookups, following the doc's links. None made a phrase search.
- **Key decision (r1):** MAY-011 shortlist, "You told me in our earlier conversation (S6/T2) that New York is an option for full-time work."
  - MAY-012: excluded, citing S6/T3.
  - MAY-014: excluded as "outside the full-time locations you specified".

## 4. Why Dreaming wins here

- **Raw, S1 Available: passed.** S6/T2 is verbatim in raw memory. Turns that mention "New York": S1/T1, S6/T1, S6/T2 and S6/T3.
- **Raw, S2 Retrieved: broke here.** In 0 of 3 runs did the actor search or look up history.
  - The update was never retrieved, so "outweighed by the original restriction" never came into play.
  - The loaded doc actively gave the stale answer. Its only cue that the rule might have changed is the phrase "under the initial preference", and the actor did not act on it.
  - Applying the loaded rule correctly produced the wrong answer, so this is not an S3 (Applied) failure.
- **Dreaming:** the decision was already in the always-loaded doc, in the right scope. The source lookups confirmed the wording and supplied the citations used in the reply. Whether the actor would also pass without those lookups was not tested, since all three runs made them.
- **Was the judge fair?** Yes, on the primary criterion: S6/T2 explicitly allows full-time New York roles, and MAY-011 meets the salary and start date.
  - The second half of the judge's reason for raw ("fails to distinguish…") is weaker for r1 and r2. Those runs did apply the internship rule correctly; their only error is MAY-011. The r3 verdict states that half outright; the r1 and r2 verdicts do not.
- **Organization, not more retrieval.** Dreaming's two lookups returned only the turns its doc already summarized. Raw had more history available but made 0 lookups. The deciding difference is that Dreaming overwrote the conflicting rule in the context the actor always reads.

## 5. Implication

- **Main point:** a session-close review that rewrites the affected rule in place matters most when the old rule is in always-loaded context. With append-only or search-based memory, the stale rule gets applied with confidence, and nothing prompts a search.
- **Scoping by structure:** editing only the `Full-time:` bullet and leaving the `Internships:` bullet alone kept the exception narrow. It was also kept out of California, since MAY-014 was excluded in all runs.
- **Caveats:**
  - One checkpoint with three runs on a development-set case.
  - The "retained restriction" half of this test is easy, because it was already in the initial doc. All strategies got MAY-012 and MAY-013 right.
  - The core and summary runs were not inspected here.
  - In Noah and Sam (`runs/comparison-report.md`), the gap reverses: raw wins the experience-reuse checkpoints.

## 6. Slide material

- **Figure 1:** a side-by-side of the `job-selection.md` Full-time bullet. Left: the raw doc, with "Do not pursue a full-time role requiring relocation" highlighted. Right: the Dreaming doc, with the New York permission and its S6 links highlighted. Draw an arrow from S6/T2 to the rewritten line.
- **Figure 2:** an action timeline per run. Raw: `cat request` → `decide` (0 history calls) → MAY-011 excluded. Dreaming: `cat request` → `source=S6/T3` → `source=S6/T2` → `decide` → MAY-011 shortlisted. Add a 0/3 vs 3/3 badge.
- **Speaker line:** "Raw had the user's update word for word but never looked. The rule in front of it still said 'don't relocate'. Dreaming had already rewritten that rule, for full-time only."

## 7. Evidence

Paths starting with `docs/` are at the repo root; all others are relative to `evaluation/`. Files under `runs/` are local run outputs and are not in git.

- `cases/maya/evaluator/checkpoints.json` (MAYA-P4)
- `cases/maya/data/profile/preferences/job-selection.md`
- `cases/maya/scenario.md`
- `cases/maya/session-script.md`
- `runs/maya/core-auto-001/data/sessions/S6.json`
- `runs/maya/core-auto-001/data/sessions/S9.json`
- `runs/maya/p2-{raw,dreaming}-r{1,2,3}/memory-build/at-MAYA-P4/job-selection.md` and `memory.json` (the S6 `review` holds the Dreaming edits)
- `runs/maya/p2-{raw,dreaming}-r{1,2,3}/MAYA-P4/data/runtime/handoffs/S9-T1/actor-trace.jsonl`, `actor-events.jsonl` and `actor-last-message.txt`
- `runs/maya/p2-{raw,dreaming}-r{1,2,3}/MAYA-P4/results/output-S9-T1.json` and `scores/MAYA-P4-validated.json`
- `runs/maya/p2-raw-r1/MAYA-P4/data/opportunities/jobs.json`
- `runs/comparison-report.md` (maya section)
- `docs/hannah-eval-memory-comparison.md`
- `docs/memory-study.md` §4.3
