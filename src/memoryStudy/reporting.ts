import { z } from "zod";
import type { CaseData } from "./types.js";

const explanation = { checkpointId: z.string().min(1), reason: z.string().trim().min(1), evidence: z.array(z.string().trim().min(1)).min(1) };
const ratingSchema = z.discriminatedUnion("validity", [
  z.object({ ...explanation, validity: z.literal("valid"), verdict: z.enum(["pass", "fail"]) }).strict(),
  z.object({ ...explanation, validity: z.enum(["blocked", "non-diagnostic"]) }).strict()
]);
export const ratingsSchema = z.object({ caseId: z.string(), caseFingerprint: z.string(), ratings: z.array(ratingSchema) }).strict();

/** Arithmetic on supplied independent ratings, never a judge or a producer of ratings. */
export function summarizeRatings(data: CaseData, input: unknown) {
  const packet = ratingsSchema.parse(input);
  if (packet.caseId !== data.caseId || packet.caseFingerprint !== data.fingerprint) throw new Error("ratings_case_revision_mismatch");
  const ids = data.rubrics.map(rubric => rubric.id);
  if (new Set(packet.ratings.map(rating => rating.checkpointId)).size !== packet.ratings.length) throw new Error("duplicate_checkpoint_rating");
  if (packet.ratings.some(rating => !ids.includes(rating.checkpointId))) throw new Error("unknown_checkpoint_rating");
  const groups = data.reporting?.categories;
  if (!groups?.length) throw new Error("case_reporting_categories_required");
  const groupedIds = groups.flatMap(group => group.checkpointIds);
  if (new Set(groupedIds).size !== ids.length || groupedIds.length !== ids.length || groupedIds.some(id => !ids.includes(id))) throw new Error("reporting_category_coverage_mismatch");
  function counts(selected: string[]) {
    const ratings = packet.ratings.filter(rating => selected.includes(rating.checkpointId));
    const valid = ratings.filter(rating => rating.validity === "valid");
    const passed = valid.filter(rating => rating.validity === "valid" && rating.verdict === "pass").length;
    return { planned: selected.length, valid: valid.length, passed, failed: valid.length - passed,
      blocked: ratings.filter(rating => rating.validity === "blocked").length,
      nonDiagnostic: ratings.filter(rating => rating.validity === "non-diagnostic").length,
      unrated: selected.length - ratings.length, passRate: valid.length ? passed / valid.length : null };
  }
  return {
    caseId: data.caseId, caseRevision: data.revision ?? "unversioned", caseFingerprint: data.fingerprint,
    status: "development-review-only", primaryOverall: counts(ids),
    categories: groups.map(group => ({ id: group.id, label: group.label, checkpointIds: group.checkpointIds, ...counts(group.checkpointIds) })),
    memoryDependentSupplement: counts(data.rubrics.filter(rubric => rubric.historyRequiredForPositiveMemoryClaim === true).map(rubric => rubric.id)),
    interpretation: data.reporting!.interpretation,
    note: "One candidate trace, not independent samples per checkpoint. Supplied ratings are not automatically calibrated or independently verified by this arithmetic function."
  };
}
