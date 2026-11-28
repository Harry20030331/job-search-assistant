import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { afterEach, expect, test } from "vitest";
import { LocalTaskAdapter } from "./localTaskAdapter.js";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    if (resolve(dirname(root)) !== resolve(tmpdir()) || !basename(root).startsWith("local-task-view-test-")) throw new Error("unsafe_test_cleanup_path");
    await rm(root, { recursive: true, force: true });
  }
});

test("default reads hide historical bodies; controller-bound reads expose only the active session and jobs", async () => {
  const root = await mkdtemp(join(tmpdir(), "local-task-view-test-")); roots.push(root);
  const host = new LocalTaskAdapter(root);
  await host.initialize(["J1", "J2"].map(id => ({ id, title: "Fictional engineer", company: "Example (fictional)", city: "Seattle", description: "Authored unit fixture", provenance: "simulated-jd" as const, verification: "Not a verified employer page" })));
  await host.decide({ sessionId: "S1", requestId: "old-decision", decisions: [{ jobId: "J1", disposition: "shortlist", reason: "Historical relocation detail must stay in memory." }] });
  await host.draft({ jobId: "J1", status: "blocked", fields: [], blocker: "Historical project ownership detail.", observedAt: "2026-11-14T09:00:00Z" });
  const defaults = await host.read();
  expect(defaults).toMatchObject({ shortlist: ["J1"], jobs: [], actions: [], drafts: [] });
  expect(JSON.stringify(defaults)).not.toContain("Historical");
  const current = new LocalTaskAdapter(root, { sessionId: "S2", jobIds: ["J2"] });
  await current.decide({ sessionId: "S2", requestId: "new-decision", decisions: [{ jobId: "J2", disposition: "confirm", reason: "Current task uncertainty." }] });
  await current.draft({ jobId: "J2", status: "blocked", fields: [], blocker: "Current task access issue.", observedAt: "2026-11-14T10:00:00Z" });
  const view = await current.read();
  expect(view.jobs.map(job => job.id)).toEqual(["J2"]);
  expect(view.actions).toHaveLength(1);
  expect(view.actions[0]!.sessionId).toBe("S2");
  expect(view.drafts).toHaveLength(1);
  expect(view.drafts[0]).toMatchObject({ jobId: "J2", sessionId: "S2", blocker: "Current task access issue." });
  expect(JSON.stringify(view)).not.toContain("Historical");
  expect((await host.inspect()).actions).toHaveLength(2);
  expect((await host.inspect()).drafts).toHaveLength(2); // Projection must never erase the archive on a later mutation.
  const later = new LocalTaskAdapter(root, { sessionId: "S3", jobIds: ["J2"] });
  expect((await later.read()).drafts).toEqual([]);
  await expect(current.decide({ sessionId: "S1", requestId: "bad", decisions: [] })).rejects.toThrow("outside_current_task");
  await expect(current.draft({ jobId: "J1", status: "blocked", fields: [], blocker: "Wrong job", observedAt: "now" })).rejects.toThrow("outside_current_task");
}, 60_000);
