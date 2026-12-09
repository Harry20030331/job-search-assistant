# CareerOS

CareerOS is a local job-search assistant for screening roles, preparing applications, and practicing interviews. Inspired by OpenAI’s [Dreaming](https://openai.com/index/chatgpt-memory-dreaming/), our long-term memory system reviews each session so your updated preferences guide the agent’s next action.

[![Play the CareerOS product demo on YouTube](docs/careeros-cover.png)](https://youtu.be/TwRHm9o_rm4)

## Run the system

From the repository root, use Node.js 22.16 or newer to run

```sh
npm ci
npm start
```

Open the `workspace_url` printed in your terminal. On the cover, select **Have a try**, then **Try example** to open Alex’s profile. Under **Status**, select a job and click **Apply**. Review and submit the simulated application, then open **Interview preparation** from the submitted row.

The example runs locally without a Jev API key or Python setup. For live job matching, set `TYPESAFE_API_KEY` in your environment or in a `.env` file at the repository root.

![Screen jobs, review applications, and prepare for interviews using the same candidate profile and preferences across sessions.](docs/job-search-workflow.png)

## Memory architecture

CareerOS selects skills by task, loads current preferences at the start of a session, and follows source links to past conversations when it needs the original context.

![CareerOS selects procedural skills by task, retrieves episodic conversations on demand, and loads semantic preferences by default.](docs/memory-architecture.png)

<details>
<summary>How Dreaming updates preferences after a session</summary>

![Dreaming reviews the conversation alongside existing preferences, checks the scope and source of each change, and decides whether to add, revise, retract, or keep a preference.](docs/dreaming-review.png)

</details>

## Evaluation

### Evaluate Maya

With a signed-in Codex CLI, run either command from the repository root in a second terminal. To inspect the bundled trajectory, start with `npm run maya:judge`.

```sh
npm run maya        # Run all 12 sessions (47 turns), then grade 5 checkpoints
npm run maya:judge  # Grade a saved trajectory with a fresh judge
```

Without `TYPESAFE_API_KEY`, the first command grades a saved trajectory. A fresh checkout includes [Maya’s recorded Dreaming run](evaluation/evidence/maya-dreaming/). Both commands print progress and the paths to `trajectory.md` (conversation and actions) and `score.md` (verdicts and evidence).

### Full benchmark

At each checkpoint, four memory strategies use the same conversation history. A separate judge scores the agent’s first response. The full comparison covers seven candidates, five checkpoints per candidate, and three runs per strategy.

![Evaluation workflow from the shared history through the four memory strategies, the Codex actor, and the judge’s pass or fail verdict.](docs/eval-workflow-v2.png)

## Results

![Checkpoint pass rate and mean actor input tokens per checkpoint turn for Core, Summary, Raw Trace, and Dreaming. Memory maintenance is excluded from the token counts.](docs/benchmark-results.png)

[Evaluation protocol and full-run commands](evaluation/README.md) · [Results and case selection](evaluation/runs/report-shortlist.md) · [Failure analysis](evaluation/case-analysis/README.md) · [Repository structure](docs/structure.md)
