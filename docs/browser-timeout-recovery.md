# Browser connection timeout recovery

Maintenance date: 2026-11-14. This note separates Codex browser attachment failures from production Practice generation deadlines. It records local diagnosis, not a verified fix to the Codex application.

## Diagnosis

During Maya S8/T1, three `cua.getState()` calls failed after 30,834 ms, 66,777 ms and 63,779 ms. They requested browser inventory before opening the simulator. Codex desktop logs at 2026-11-15 01:45-01:47 UTC repeatedly reported `No ChatGPT browser route is available for browser session` for that execution chat. The MCP startup log had already reported `cua_repl` ready. Tool-server readiness therefore did not establish browser-route readiness.

The failure is in the desktop application's per-chat browser attachment path. The exact cause of the missing route remains unresolved. Showing the execution chat recovered several other sessions, but was insufficient for the original S8 attempt. Increasing the tool timeout to 60 seconds did not fix it. Changing the simulator's form policy, Practice's generation deadline or the model would not repair a missing browser route.

During follow-up diagnosis, the host chat successfully listed its tabs, obtained browser inventory and read the existing Practice preview showing nine questions. This establishes that the current connection and preview work; it does not establish that a fresh execution chat is reliable. The app update tool reported installed version `26.1007.71326`, build `20398`, channel `prod`, status `restart_required`. Restarting to complete the pending update is the next recovery step, not a proven remedy. No automatic application restart was performed because it would interrupt the active chat and could stop locally hosted services.

## Post-restart verification

The user restarted Codex and resumed this chat on the maintenance date. The previously blocked S8 execution chat then passed neutral discovery (5,542 ms), blank-tab creation and inspection (4,191 ms), and cleanup (97 ms), without retries or extended timeouts. After restoring the original simulator from its existing storage, that same chat opened the actual task page in 11,180 ms. Its visible cursor marker was S8/T2 with no draft controls; this was a read-only connection diagnostic, not delivery of T2 or a replacement for the blocked T1 reply.

The host also restored the existing Practice preview and completed recovery server. Practice displayed the nine previously generated questions. The capture-integrity helper passed all 48 original/recovery input-output pairs and six first-result attempts. No benchmark reply, draft, receipt or rating was added by these diagnostics. Private timing/provenance is retained under ignored `local/browser-recovery-20261114/post-restart.json`.

The update tool still returned the same installed version/build and `restart_required` after restart. Browser recovery is observed; update completion and permanent route repair are not established. This checked an existing execution chat after process restart, not a newly created chat. Fresh-chat connection readiness remains a setup gate before the revised draft-3 trajectory.

## Recovery and experiment setup

The subsequent [draft-3 replay](memory-study/memory-draft3-replay.md) completed all twelve sessions. Fresh-chat setup eventually succeeded in all twelve; S12 required a separately recorded foregrounding recovery before task delivery. One long-text input timeout also recovered during S10. This supports the setup/recovery procedure but does not establish a permanent application fix or zero tool failures.

1. Preserve the failed attempt, immutable checkpoint result and server/run locations. Complete the pending Codex restart, then restore the same services and storage if their processes ended. An old session URL remains valid only while its controller session is active.
2. Before delivering candidate material or calling the controller's `next`, show the intended fresh execution chat and run a neutral browser connection check in that chat. Use the supported in-app Browser API, open an `about:blank` tab, and verify its returned state. Retain the selected browser binding for subsequent task navigation. A successful tool-server startup or tab-creation request alone is insufficient.
3. If setup fails, show the target chat and allow one further connection attempt. Record its actual result. Stop if it still fails; do not extend deadlines repeatedly, substitute another executor or reuse the host chat for candidate work. Recheck after an application restart or other explicit environment change.
4. Deliver the task only after successful setup. Apply the same setup protocol to every strategy. Keep setup failures and time separate from task quality and retain them in reliability/cost reporting. Setup may warm the connection but must not preload history or task answers.
5. If attachment fails after a task starts, preserve its actual reply and first result. Resume development only through a separately labeled recovery attempt/branch when safe. Do not overwrite the failure or automatically repeat a state-changing click: first inspect whether the prior action saved a draft or created a receipt.

The neutral setup procedure passed in the previously blocked execution chat after restart. It still needs validation in fresh execution chats. It is an operational guard, not an enforced controller gate or a claim that routing is permanently repaired. Cross-chat isolation must still be verified separately.

## Where a repair belongs

The project does not implement Codex's browser-session registry or its route ownership. Keep simulator origin checks, explicit submission authorization and Practice deadlines intact. If the same missing-route error recurs after restart, retain a minimal private reproduction with the app version, affected chat, timestamp and relevant log excerpt for a Codex application report. Do not publish full desktop logs or credentials. The original Maya failure remains environment-blocked rather than evidence of memory quality.

Production Practice uses a separate worker and now has a 600-second ordinary-generation deadline, durable diagnostics and explicit retry behavior; see the [Practice reliability report](interview/interview-practice-reliability.md). A worker deadline or model failure must be diagnosed from that job's artifacts rather than this browser-route incident.
