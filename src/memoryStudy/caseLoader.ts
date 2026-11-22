import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { dirname, join, isAbsolute, relative, resolve, sep } from "node:path";
import { z } from "zod";
import { documentSchema } from "../memory/memoryDocuments.js";
import type { CaseData, Form, Packet, Session, Job, Field } from "./types.js";

const manifestSchema = z.object({
  schemaVersion: z.literal("memory-case-authoring-v1"), caseId: z.string().regex(/^[a-z0-9-]+$/),
  fictional: z.literal(true), initialDocuments: z.record(z.string()), resume: z.string(),
  revision: z.string().optional(),
  siteCatalog: z.string(), siteForms: z.string(), interviewPackets: z.string(),
  trace: z.string(), checkpoints: z.string(), sessionCount: z.number(), jobCount: z.number(), checkpointCount: z.number()
}).passthrough();

/** Load only an explicitly selected fictional case, never the current candidate workspace. */
export async function loadStudyCase(path: string): Promise<CaseData> {
  const root = await realpath(resolve(path));
  const files: Record<string, string> = {};
  async function read(name: string) {
    if (isAbsolute(name)) throw new Error("absolute_case_path");
    const target = await realpath(resolve(root, name));
    const tail = relative(root, target);
    if (tail === ".." || tail.startsWith(`..${sep}`) || isAbsolute(tail)) throw new Error("case_path_escape");
    files[name] = await readFile(target, "utf8");
    return files[name]!;
  }
  const manifest = manifestSchema.parse(JSON.parse(await read("case.json")));
  const documents = documentSchema.parse(Object.fromEntries(await Promise.all(
    Object.entries(manifest.initialDocuments).map(async ([name, file]) => {
      const text = await read(file);
      if (name === 'profile' && file.endsWith('.json')) {
        const profile = z.object({schemaVersion: z.literal('memory-case-candidate-v1'), fictional: z.literal(true), profileMarkdown: z.string().min(1)}).passthrough().parse(JSON.parse(text));
        return [name, profile.profileMarkdown];
      }
      return [name, text];
    })
  )));
  const resume = await read(manifest.resume);
  const catalog = JSON.parse(await read(manifest.siteCatalog)) as { fictional: boolean; jobs: Job[]; provenance?: { fieldProvenance?: string } };
  if (catalog.provenance?.fieldProvenance) await read(join(dirname(manifest.siteCatalog), catalog.provenance.fieldProvenance));
  const forms = JSON.parse(await read(manifest.siteForms)) as { fictional: boolean; commonFields: Field[]; forms: Form[] };
  const packets = JSON.parse(await read(manifest.interviewPackets)) as { fictional: boolean; packets: Packet[] };
  const trace = JSON.parse(await read(manifest.trace)) as { fictional: boolean; caseId: string; sessions: Session[] };
  const rubrics = JSON.parse(await read(manifest.checkpoints)) as { fictional: boolean; checkpoints: CaseData["rubrics"]; reporting?: CaseData["reporting"] };
  if (typeof manifest.leakageAudit === "string") await read(manifest.leakageAudit); // Fingerprint private audit changes too; never expose them in task views.
  if (![catalog, forms, packets, trace, rubrics].every(value => value.fictional === true) || trace.caseId !== manifest.caseId) throw new Error("fictional_case_required");
  if (catalog.jobs.length !== manifest.jobCount || trace.sessions.length !== manifest.sessionCount || rubrics.checkpoints.length !== manifest.checkpointCount) throw new Error("case_count_mismatch");
  const unique = (values: string[]) => values.length === new Set(values).size;
  if (!unique(catalog.jobs.map(job => job.id)) || !unique(trace.sessions.map(session => session.id))) throw new Error("duplicate_case_id");
  for (const session of trace.sessions) {
    if (!session.turns.length || !unique(session.turns.map(turn => turn.id))) throw new Error("invalid_session_turns");
    for (const jobId of session.jobIds) if (!catalog.jobs.some(job => job.id === jobId)) throw new Error("unknown_session_job");
    for (const turn of session.turns) {
      if (turn.requiresArtifact && !["current-draft", "current-plan"].includes(turn.requiresArtifact)) throw new Error("unknown_continuation_guard");
      for (const event of turn.controllerEvents ?? []) {
        if (!["accept-current-draft", "authorize-simulated-submit", "accept-current-plan", "pause-current-task", "resume-current-task"].includes(event)) throw new Error("unknown_delivery_event");
      }
    }
  }
  const fingerprint = createHash("sha256").update(JSON.stringify(Object.fromEntries(Object.entries(files).sort()))).digest("hex");
  return { caseId: manifest.caseId, revision: manifest.revision, fingerprint, documents, resume, jobs: catalog.jobs,
    commonFields: forms.commonFields, forms: forms.forms, packets: packets.packets,
    sessions: trace.sessions, rubrics: rubrics.checkpoints, reporting: rubrics.reporting };
}
