# Memory evaluation

![Evaluation workflow](../docs/eval-workflow-v2.png)

At each checkpoint, four strategies use the same prior conversation history. An actor screens jobs, drafts an application, or prepares for an interview. The evaluator freezes the first task result and a separate judge grades it against the checkpoint rubric.

## Evaluate Maya

`npm run maya` runs all 47 scripted turns with Dreaming and grades the first response at each of Maya’s five checkpoints. If TypeSafe is unconfigured, it automatically follows the same path as `npm run maya:judge`. Both commands use your signed-in Codex CLI and consume model quota.

`npm run maya:judge` grades the [bundled Dreaming trajectory](evidence/maya-dreaming/) on a fresh checkout. If you have local recordings, it prefers the team's original `evaluation/runs/maya/core-auto-001/` when present, then the latest completed local Maya run for the current case revision. The bundled trajectory was recorded separately from the [published comparison](case-analysis/MAYA-P4.md#7-evidence). Each grading attempt writes to its own directory under `evaluation/runs/maya/`.

| Output | Contents |
| --- | --- |
| `trajectory.md` | All 12 sessions with Maya’s requests, the agent’s recorded replies, and saved actions. |
| `score.md` | The five checkpoint verdicts, explanations, and links to the evidence. |
| `scores/report.json` | Machine-readable judgments, actor usage and environment-validity status. |

## Reproduce the full comparison

From the repository root, record one complete reference history, then branch all four memory strategies from the same checkpoint snapshots. Choose a new reference run ID for a new history.

```sh
npm run memory:eval -- actor-check
npm run memory:eval -- run --case maya --run-id maya-reference --strategy core-interaction --actor codex
npm run memory:eval -- batch --reference evaluation/runs/maya/maya-reference --actor codex
```

The batch runs three repetitions per strategy. Other authored cases follow the same procedure using their case IDs. The [protocol](../docs/hannah-eval-memory-comparison.md) describes actor setup, evidence, judging, and retry behavior.

| Location | Contents |
| --- | --- |
| [cases/](cases/) and [job-pool/](job-pool/) | Fictional candidate inputs, scripted sessions, checkpoint rubrics, and pinned job listings. |
| [runs/_shortlist/](runs/_shortlist/) | Archived judge labels and case-selection records. |
| `runs/<case>/<run-id>/` | Locally generated full runs. Working state lives in `data/`; frozen responses and scores live in `results/`. |
| [Primary results](runs/report-shortlist.md) · [All ten cases](runs/comparison-report.md) · [Case analyses](case-analysis/README.md) | Reported results and explanations of individual successes and failures. |
