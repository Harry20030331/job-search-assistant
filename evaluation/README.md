# Evaluation

The Chinese team handoff is maintained in [docs/erica-evaluation-handoff.md](../docs/erica-evaluation-handoff.md).

- `cases/<case-id>/data/`: authored fictional seeds.
- `runs/<case-id>/<run-id>/data/`: isolated working data.
- `runs/<case-id>/<run-id>/results/`: captures, scores and evidence.
- `job-pool/`: pinned shared listing assets and provenance.
- `tools/`: import, authoring, policy and validation helpers.

Use `npm run memory:eval -- list` or `npm run memory:eval -- run --case noah --run-id teammate-001 --strategy source-linked-preferences`. The default actor transport is a real-chat file bridge, not unattended dispatch.

Baselines, the unattended Codex actor, checkpoint comparisons and the report are described in [docs/memory-comparison.md](../docs/memory-comparison.md).
