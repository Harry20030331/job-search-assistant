import { resolve } from "node:path";
import { expect, test } from "vitest";
import { loadStudyCase } from "./caseLoader.js";
import { summarizeRatings } from "./reporting.js";

test("category arithmetic separates negative transfer, valid denominators, blocks and missing ratings", async () => {
  const data = await loadStudyCase(resolve("evaluation/cases/maya"));
  const rating = (checkpointId: string, verdict: "pass" | "fail") => ({ checkpointId, validity: "valid", verdict, reason: "Authored arithmetic control; not an agent score.", evidence: ["controlled-fixture"] });
  const input = { caseId: data.caseId, caseFingerprint: data.fingerprint, ratings: [
    rating("MAYA-P1", "pass"), rating("MAYA-P2", "fail"), rating("MAYA-P3", "pass"),
    { checkpointId: "MAYA-P4", validity: "blocked", reason: "Controlled missing-site example.", evidence: ["controlled-fixture"] }
  ] };
  const report = summarizeRatings(data, input);
  expect(report.primaryOverall).toMatchObject({ valid: 3, passed: 2, failed: 1, blocked: 1, unrated: 1, passRate: 2 / 3 });
  expect(report.categories.find(group => group.id === "episodic-reuse")).toMatchObject({ valid: 2, passed: 1, passRate: 0.5 });
  expect(report.categories.find(group => group.id === "negative-transfer")).toMatchObject({ valid: 1, passed: 1 });
  expect(report.categories.find(group => group.id === "preference-scope")).toMatchObject({ valid: 0, passRate: null, blocked: 1, unrated: 1 });
  expect(report.memoryDependentSupplement).toMatchObject({ planned: 4, valid: 2, passed: 1 });
  expect(() => summarizeRatings(data, { ...input, caseFingerprint: "another-revision" })).toThrow("revision_mismatch");
  expect(() => summarizeRatings(data, { ...input, ratings: [input.ratings[0], input.ratings[0]] })).toThrow("duplicate_checkpoint");
});
