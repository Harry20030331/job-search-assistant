import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, expect, test, vi } from "vitest";

const { spawn } = vi.hoisted(() => ({ spawn: vi.fn() }));
vi.mock("node:child_process", async importOriginal => ({ ...await importOriginal<typeof import("node:child_process")>(), spawn }));
import { pythonAction } from "./webActions.js";

afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); });
function childProcess() {
  const child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), kill: vi.fn()
  });
  spawn.mockReturnValueOnce(child);
  return child;
}

test("missing Python dependencies are an unavailable runtime, with no private stderr in the public error", async () => {
  const child = childProcess();
  const result = pythonAction("decide", "fictional-workspace", {});
  child.stderr.write("ModuleNotFoundError at a private installation path");
  child.emit("close", 1);
  await expect(result).rejects.toThrow("interview_generation_unavailable");
});

test("a domain-reported stale plan keeps its conflict classification", async () => {
  const child = childProcess();
  const result = pythonAction("decide", "fictional-workspace", {});
  child.stdout.write(JSON.stringify({ error: "plan_conflict" })); child.emit("close", 1);
  await expect(result).rejects.toThrow("interview_plan_conflict");
});

test("successful queue responses retain their exact job identity", async () => {
  const child = childProcess();
  const result = pythonAction("decide", "fictional-workspace", {});
  child.stdout.write(JSON.stringify({ status: "queued", job_id: "controlled-job" })); child.emit("close", 0);
  await expect(result).resolves.toEqual({ status: "queued", job_id: "controlled-job" });
});

test.each(["null", "[]", "invalid JSON", "x".repeat(16_385)])("invalid or oversized runtime output fails as unavailable: case %#", async output => {
  const child = childProcess();
  const result = pythonAction("decide", "fictional-workspace", {});
  child.stdout.write(output); child.emit("close", 0);
  await expect(result).rejects.toThrow("interview_generation_unavailable");
});

test("a Python startup deadline is not presented as a changed plan", async () => {
  vi.useFakeTimers();
  const child = childProcess();
  const result = pythonAction("decide", "fictional-workspace", {});
  const rejected = expect(result).rejects.toThrow("interview_generation_unavailable");
  await vi.advanceTimersByTimeAsync(20_000);
  await rejected;
  expect(child.kill).toHaveBeenCalledOnce();
});
