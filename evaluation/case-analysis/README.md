# Case analysis

Four checkpoints from the 7 shortlisted cases ([report-shortlist.md](../runs/report-shortlist.md)), analysed for the presentation. Dreaming is the strategy we propose, so the cases are chosen around it:

- two where raw trace passed and Dreaming failed;
- one where Dreaming passed and raw trace failed;
- one Maya checkpoint, where Dreaming is strongest.

Each document traces a failure to the first stage that broke, using the stages in [`docs/failure-analysis-plan.md`](../../docs/failure-analysis-plan.md): S1 Stored, S2 Retrieved, S3 Applied, S4 Judged. Paths under "Evidence" are relative to `evaluation/`. Most point into `runs/`, which is local and not tracked by git.

| Checkpoint | Capability | raw | dreaming | First broken stage | Takeaway |
| --- | --- | --- | --- | --- | --- |
| [NOAH-P3](NOAH-P3.md) | experience-reuse | 3/3 | 0/3 | Dreaming: S3 Applied | Dreaming stored the practice difficulty and loaded it into context, but filed it under the first employer ("For Aurelian preparation…"). The actor did not carry it to SpruceID. Raw passed because its project-name search matched the saved tool output of the source turn. |
| [ELI-P2](ELI-P2.md) | pause-versus-update | 3/3 | 2/3 | Dreaming r1: S2 Retrieved | The session-close review left the January 12 application pause in Core only, as a "one-off decision". r1 searched only employer names and never found it; r2 and r3 did. Same memory, different searches: a fragile design plus actor variance. |
| [OWEN-P5](OWEN-P5.md) | preference-scope | 1/3 | 3/3 | Raw r2, r3: S2 Retrieved | Dreaming's always-loaded doc held the Frontier-only, mentoring-conditional relocation exception. Raw searched the right terms, but the exception turn was buried about 27k characters into a long result and got cut off. Core and summary also pass 3/3, so this shows the cost of retrieval volume more than a Dreaming-only advantage. |
| [MAYA-P4](MAYA-P4.md) | scoped-preference-update | 0/3 | 3/3 | Raw: S2 Retrieved (no lookup) | Dreaming rewrote the full-time relocation rule in place ("Relocation to New York is acceptable; do not generalize…") and kept the internship restriction. Raw read the stale initial rule and made no history lookups. A memory-organization win, not a retrieval win. |

## Slide figures

One figure per checkpoint in `figures/` (PNG and SVG): `noah-p3`, `eli-p2`, `owen-p5`, `maya-p4`. Quoted text is copied from the run records. To change wording, edit `figures/casefig.py` and run `python3 casefig.py` (needs `rsvg-convert`).

## Patterns across the four

- **Dreaming wins when the review updates a standing rule in the always-loaded documents** (MAYA-P4, OWEN-P5). The actor then gets the decision without searching.
- **Dreaming loses when the review files a fact in the wrong scope or leaves it out of the documents:** under one employer (NOAH-P3), or as a "one-off" kept only in Core (ELI-P2). The actor then has to search for it, or carry it across contexts itself, and it often does not.
- **Raw's wins and losses both come from search volume.** Searching tool output finds turns whose dialogue does not match the query (NOAH-P3, ELI-P2). Long results can also hide the needed turn (OWEN-P5).
