# Practice generation reliability checks

Maintenance date: 2026-11-14. This repair concerns ordinary Interview practice generation. It preserves exact plan acceptance, source freshness, coding-answer checks, explicit retries, the fixed UI v81 and historical experiment settings. All generation checks below use fictional candidates and synthetic fixture approval, not a real candidate or human approval.

## Findings and changes

- The local installation had no configured Interview environment and fell back to Python 3.15 without the locked dependencies. Installed the repository's isolated Python 3.12.15 environment and locked packages. The readiness check now treats Google libraries as optional for practice, consistent with the storage/runtime contract. A separate core-only environment passed `interview:check` with Google libraries absent.
- Full SWE generation took 177.937 seconds against an inherited 180-second experiment deadline. That successful observation does not prove a teammate's old failure had the same cause, but shows the deadline had little margin. Ordinary website generation and `interview:practice` now use a separate 600-second deadline. Historical node defaults and `configs/midpoint.toml` remain unchanged. There is still one invocation per explicitly requested attempt; no automatic retry was added.
- CLI absence, a failed/timed-out version probe and process-launch failures now produce a durable private invocation diagnostic instead of escaping before logs exist. A CLI rejection that closes stdin early no longer loses its error stream to an uncaught broken-pipe exception. Inline-only nodes explicitly disable the shell tool as well as apps/plugins/other agents.
- The website worker preserves unexpected early exceptions in its private output directory and records returned node status. Runtime/access failures receive `generation_unavailable`; validation failures retain `generation_failed`. Raw exceptions and paths stay outside the public job response. Lease expiry, publication fencing, successful pack commits and deliberate retry behavior remain guarded.
- The TypeScript bridge now distinguishes malformed/missing Python output, unavailable processes and startup deadlines from a domain-reported plan conflict. A missing dependency no longer falsely reports that the user changed the plan.
- Two demo interview tests used a POSIX shebang executable and failed on Windows before the fake queue command could run. Their Windows fixture now invokes Node with a test-only queue preload and restores the environment after each test. Production chat-delivery code and its fixed arguments are unchanged.

## Actual generation observations

These are three development attempts with the configured `gpt-6-luna` model, not a success-rate estimate or a semantic-quality evaluation. The first two were baseline reproductions before the runtime repairs; the third used the repaired website worker.

| Entry | Result | Model seconds | Questions | Executable coding tests |
| --- | --- | ---: | ---: | --- |
| Recruiter, production worker in a new fictional run | Ready | 119.062 | 8 | No coding in this round |
| SWE, production worker in another fictional run | Ready | 177.937 | 8 | Two answers passed their five and four declared tests |
| Actual website approval button, revised recruiter Plan v2 | Ready | 127.781 | 9 | No coding in this round |

All three recorded zero actor shell commands. The repaired website invocation also records `features.shell_tool=false` and a 600-second deadline. The browser went from plan review to generation, then the Practice view displayed nine questions without a manual reload. Expanded the first answer and verified separate Method and Sample answer content. Exact existing approval was used; source and code checks were not bypassed. Declared coding tests are not independent proof that an arbitrary generated answer is correct.

Private preserved attempts, timing summaries and a screenshot are under ignored `local/practice-repair-20261114/`. The separate website preview is under ignored `local/practice-ui-repair-20261114/`. The original temporary outputs and previous authored material rows were not replaced. Do not commit these private runtime directories.

## Regression scope

- The complete offline Python suite passed 284 tests after the runtime/diagnostic changes. The subsequently added website-deadline test passed separately and verifies the pinned experiment settings are unchanged.
- The final combined TypeScript selection passed 36 tests across six files: practice backend, Python selection, polling, workbench, rendering and Windows demo delivery. The original two Windows fixture failures were reproduced before the correction and passed afterward; no test was skipped in the final combined run.
- Typecheck, UI contract v81 and structural boundary checks passed. No UI baseline was regenerated.
- Negative controls cover missing CLI, probe timeout, launch failure, early stdin rejection, malformed Python output, stale-plan conflicts, private error retention and no automatic retry. Existing guards cover outdated approval, changed inputs, lease expiry and late publication.

This does not identify every historical teammate error: their original failed run was not available on this machine. It establishes the current local paths above and makes later failures inspectable. Live Google operations, real employer actions, held-out material quality and whole-repository portability are outside these checks.

## Team retest and next work

1. After reviewing and syncing the repair, run `npm ci`, `npm run interview:setup` and `npm run interview:check` on the teammate's machine. Confirm its own Codex login. Model/account access on this computer does not establish access on another one.
2. Retry the original failed Plan through its existing Retry control. Keep the exact approval if the plan/sources remain current; review a new plan if they changed. Preserve the failed job and its private output pointer. Ask Codex to inspect that attempt instead of repeatedly creating new plans or retrying automatically.
3. The Maya draft-2 development replay has now traversed all twelve sessions across the original run and a recovery branch. See the [replay findings](../memory-study/memory-replay-progress.md) for actual evidence and draft-3 repairs. Review the revised script and collect a fresh reference trajectory; do not relabel the recovery runs as a clean history.
4. Freeze reviewed reference prefixes and validate isolation before comparing memory strategies or assigning benchmark scores. Expand the next candidate traces around correction, gradual style learning and rejection-driven changes using the dataset coverage plan.

The repair remains local until explicitly authorized for commit/push.
