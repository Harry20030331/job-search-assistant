# Evaluation

![Evaluation workflow](../docs/eval-workflow-v2.png)

*Evaluation protocol. For each of 7 candidates' multi-session job-search traces, the history before each of 5 checkpoints is turned into memory by one of four strategies (Core, Summary, Raw trace, Dreaming). A Codex actor answers the checkpoint turn with that memory, and an LLM judge grades it pass/fail (3 runs each).*

The Chinese team handoff is maintained in [docs/erica-evaluation-handoff.md](../docs/erica-evaluation-handoff.md).

- `cases/<case-id>/data/`: authored fictional seeds.
- `runs/<case-id>/<run-id>/data/`: isolated working data.
- `runs/<case-id>/<run-id>/results/`: captures, scores and evidence.
- `job-pool/`: pinned shared listing assets and provenance.
- `tools/`: import, authoring, policy and validation helpers.

Use `npm run memory:eval -- list` or `npm run memory:eval -- run --case noah --run-id teammate-001 --strategy source-linked-preferences`. The default actor transport is a real-chat file bridge, not unattended dispatch.

Baselines, the unattended Codex actor, checkpoint comparisons and the report are described in [docs/hannah-eval-memory-comparison.md](../docs/hannah-eval-memory-comparison.md).

Results: [runs/report-shortlist.md](runs/report-shortlist.md) (main result, 7 cases; case selection in `runs/_shortlist/case-review.json`) and [runs/comparison-report.md](runs/comparison-report.md) (all 10 authored cases).
