import { readFile, realpath, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { z } from "zod";
import { acquireWindowsFileLock } from "../recordLock.js";
import { writePrivateFile } from "../storage/privateFiles.js";

const text = z.string().trim().min(1);
const job = z.object({ id: text, title: text, company: text, city: text, description: text,
  officialUrl: z.string().url().optional(), provenance: z.enum(["simulated-jd", "unverified-saved-posting", "browser-verified"]),
  verification: text }).strict();
const decision = z.object({ jobId: text, disposition: z.enum(["shortlist", "confirm", "exclude"]), reason: text }).strict();
const draft = z.object({ jobId: text, status: z.enum(["blocked", "local-review"]),
  fields: z.array(z.object({ question: text, answer: z.string(), source: text }).strict()),
  blocker: z.string(), observedUrl: z.string().url().optional(), observedAt: text }).strict();
const action = z.object({ sessionId: text, requestId: text, decisions: z.array(decision) }).strict();
const taskScope = z.object({ sessionId: text, jobIds: z.array(text) }).strict();
const storedDraft = draft.extend({ sessionId: text.optional() });
const schema = z.object({ version: z.literal(1), fictional: z.literal(true), jobs: z.array(job),
  shortlist: z.array(text), pending: z.array(text), actions: z.array(action), drafts: z.array(storedDraft) }).strict();
export type LocalJob = z.infer<typeof job>;
export type LocalTaskScope = z.infer<typeof taskScope>;
export interface TaskStateAdapter {
  /** Common progress plus the controller-bound current task, never an unrestricted archive. */
  read(): Promise<z.infer<typeof schema>>;
  decide(input: z.infer<typeof action>): Promise<unknown>;
  draft(input: z.infer<typeof draft>): Promise<unknown>;
}
/** Isolated local experiment only. A future virtual website can implement TaskStateAdapter. */
export class LocalTaskAdapter implements TaskStateAdapter {
  private readonly scope?: LocalTaskScope;
  constructor(readonly root: string, scope?: LocalTaskScope) { this.scope = scope ? taskScope.parse(scope) : undefined; }
  get path() { return join(resolve(this.root), "local-tasks.json"); }
  async initialize(jobs: LocalJob[]) {
    await writePrivateFile(this.path, JSON.stringify(schema.parse({ version:1, fictional:true, jobs,
      shortlist:[], pending:[], actions:[], drafts:[] }), null, 2) + "\n", { flag:"wx" });
  }
  private async readState() { return schema.parse(JSON.parse(await readFile(this.path, "utf8"))); }
  /** Host/operator diagnostics only; never expose this through the agent's task tools. */
  async inspect() { return this.readState(); }
  async read() {
    const state = await this.readState();
    const scope = this.scope;
    if (scope?.jobIds.some(id => !state.jobs.some(job => job.id === id))) throw new Error("scope_job_missing");
    return {
      ...state,
      jobs: scope ? state.jobs.filter(job => scope.jobIds.includes(job.id)) : [],
      actions: scope ? state.actions.filter(action => action.sessionId === scope.sessionId).map(action => ({ ...action,
        decisions: action.decisions.filter(decision => scope.jobIds.includes(decision.jobId)) })).filter(action => action.decisions.length) : [],
      // Legacy drafts have no owner session. Retain them on disk, but fail closed in task views.
      drafts: scope ? state.drafts.filter(draft => draft.sessionId === scope.sessionId && scope.jobIds.includes(draft.jobId)) : []
    };
  }
  private async update(fn: (state: z.infer<typeof schema>) => unknown) {
    const path = await realpath(this.path); const unlock = await acquireWindowsFileLock(path, 5000);
    let temporary: string | undefined;
    try {
      const state = await this.readState(); const before = JSON.stringify(state); const result = fn(state);
      if (JSON.stringify(state) !== before) {
        schema.parse(state); temporary = join(resolve(this.root), `.${randomUUID()}.tmp`);
        await writePrivateFile(temporary, JSON.stringify(state, null, 2) + "\n", { flag:"wx" });
        await rename(temporary, path); temporary = undefined;
      }
      return result;
    } finally { if (temporary) await unlink(temporary); await unlock(); }
  }
  async add(jobs: LocalJob[]) {
    const parsed = z.array(job).parse(jobs);
    return this.update(state => {
      for (const value of parsed) {
        const existing = state.jobs.find(j => j.id === value.id);
        if (existing && JSON.stringify(existing) !== JSON.stringify(value)) throw new Error("job_identity_conflict");
        if (!existing) state.jobs.push(value);
      }
      return { added: parsed.map(j => j.id) };
    });
  }
  async decide(input: z.infer<typeof action>) {
    const parsed = action.parse(input);
    if (this.scope && (parsed.sessionId !== this.scope.sessionId || parsed.decisions.some(decision => !this.scope!.jobIds.includes(decision.jobId)))) throw new Error("decision_outside_current_task");
    return this.update(state => {
      const existing = state.actions.find(a => a.requestId === parsed.requestId);
      if (existing) { if (JSON.stringify(existing) !== JSON.stringify(parsed)) throw new Error("decision_conflict"); return existing; }
      if (new Set(parsed.decisions.map(d => d.jobId)).size !== parsed.decisions.length) throw new Error("duplicate_decision");
      for (const d of parsed.decisions) {
        if (!state.jobs.some(j => j.id === d.jobId)) throw new Error("job_missing");
        state.shortlist = state.shortlist.filter(key => key !== d.jobId);
        state.pending = state.pending.filter(key => key !== d.jobId);
        if (d.disposition === "shortlist") state.shortlist.push(d.jobId);
        if (d.disposition === "confirm") state.pending.push(d.jobId);
      }
      state.actions.push(parsed); return parsed;
    });
  }
  async draft(input: z.infer<typeof draft>) {
    const parsed = draft.parse(input);
    if (this.scope && !this.scope.jobIds.includes(parsed.jobId)) throw new Error("draft_outside_current_task");
    return this.update(state => {
      const target = state.jobs.find(j => j.id === parsed.jobId);
      if (!target) throw new Error("job_missing");
      if (parsed.fields.length && target.provenance !== "browser-verified") throw new Error("verified_fields_required");
      if (parsed.status === "blocked" && !parsed.blocker) throw new Error("blocker_required");
      const owned = this.scope ? { ...parsed, sessionId: this.scope.sessionId } : parsed;
      state.drafts = state.drafts.filter(d => d.jobId !== parsed.jobId).concat(owned);
      return parsed;
    });
  }
}
