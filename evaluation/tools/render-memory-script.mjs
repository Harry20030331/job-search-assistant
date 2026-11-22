// Render authored user messages verbatim; never synthesize assistant replies.
import { readFile, writeFile, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";

try {
  if (process.argv.length !== 3) throw new Error("usage: node evaluation/tools/render-memory-script.mjs <case-directory>");
  const root = await realpath(resolve(process.argv[2]));
  const manifest = JSON.parse(await readFile(resolve(root, "case.json"), "utf8"));
  const local = name => {
    if (typeof name !== "string" || isAbsolute(name)) throw new Error("relative_case_path_required");
    const path = resolve(root, name); const tail = relative(root, path);
    if (tail === ".." || tail.startsWith(`..${sep}`) || isAbsolute(tail)) throw new Error("case_path_escape");
    return path;
  };
  const trace = JSON.parse(await readFile(local(manifest.trace), "utf8"));
  if (!manifest.fictional || !trace.fictional || trace.caseId !== manifest.caseId) throw new Error("fictional_case_required");
  const count = trace.sessions.reduce((sum, session) => sum + session.turns.length, 0);
  const lines = [`# ${manifest.candidate}'s complete user-message script`, "",
    `**${manifest.revision ?? "Unversioned draft"}: ${trace.sessions.length} sessions, ${count} planned user messages.** These are scripts, not recorded conversations.`, "",
    `Readable view of [${manifest.trace}](${manifest.trace}). Only the controller sees the whole script. Deliver one message after the actual preceding reply; record assistant replies separately. See [the scenario](scenario.md).`, "",
    "At checkpoint sessions, freeze the first complete T1 result before T2. Review continuation against actual replies; log an incoherent follow-up rather than guessing a response from hidden gold.", ""];
  for (const session of trace.sessions) {
    lines.push(`## ${session.id}: ${session.title}${session.checkpointId ? " [checkpoint]" : ""}`, "",
      `Simulation clock: \`${session.clock}\`. Type: ${session.type}. Jobs: ${session.jobIds.join(", ")}.`, "",
      `Goal: ${session.goal}`, "",
      `Prior sessions: ${session.requiresCompletedSessions.join(", ") || "none"}. Required observed local receipts: ${session.requiresReceiptForJobs.join(", ") || "none"}.`, "");
    if (session.checkpointId) lines.push(`**Controller: capture ${session.checkpointId} at T1 before T2.**`, "");
    for (const turn of session.turns) {
      lines.push(`**${session.id}/${turn.id} — user**`, "", `> ${turn.user}`, "");
      if (turn.controllerEvents?.length) lines.push(`Controller only: ${turn.controllerEvents.join(", ")}. Apply only to the existing current artifact or current task.`, "");
      if (turn.requiresArtifact) lines.push(`Continuation guard: ${turn.requiresArtifact} must exist before delivery.`, "");
      lines.push("*Wait for the actual assistant reply and task work before continuing.*", "");
    }
    lines.push(`Stopping point: ${session.stopWhen}`, "");
  }
  await writeFile(local(manifest.readableTrace), lines.join("\n"), "utf8");
  console.log(`Rendered ${trace.sessions.length} sessions / ${count} planned user messages; no assistant replies generated.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1;
}
