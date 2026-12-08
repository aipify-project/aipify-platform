/**
 * Client/server shared publish readiness checks for individual FAQ/Article publish.
 * Mirrors Core `_kel278_assert_publishable` business rules without inventing a new state machine.
 */

export type KnowledgePublishBlocker =
  | "not_approved"
  | "empty_audiences"
  | "pending_classification"
  | "missing_visibility_purpose";

export type KnowledgePublishReadinessInput = {
  workflowStatus: string | null | undefined;
  audiences: readonly string[] | null | undefined;
  visibilityPurposes?: readonly string[] | null;
  audienceClassificationStatus?: string | null;
};

export function evaluateKnowledgePublishReadiness(
  input: KnowledgePublishReadinessInput,
): { ok: true } | { ok: false; blockers: KnowledgePublishBlocker[] } {
  const blockers: KnowledgePublishBlocker[] = [];
  const status = (input.workflowStatus || "").trim();
  if (status !== "approved" && status !== "published") {
    blockers.push("not_approved");
  }
  const audiences = (input.audiences ?? []).map((value) => value.trim()).filter(Boolean);
  if (audiences.length === 0) {
    blockers.push("empty_audiences");
  }
  if (input.audienceClassificationStatus === "pending_classification") {
    blockers.push("pending_classification");
  }
  const purposes = (input.visibilityPurposes ?? []).map((value) => value.trim()).filter(Boolean);
  const hasPurpose =
    purposes.includes("faq_display") || purposes.includes("kompis_retrieval");
  // Empty purposes on approved+audiences rows still fail Core; require explicit purposes.
  if (!hasPurpose) {
    blockers.push("missing_visibility_purpose");
  }
  if (blockers.length) return { ok: false, blockers };
  return { ok: true };
}

export function mapKnowledgeActionErrorToPublishBlocker(
  errorCode: string | null | undefined,
  rpcHint?: string | null,
): KnowledgePublishBlocker | "action_failed" {
  const hint = `${errorCode ?? ""} ${rpcHint ?? ""}`.toLowerCase();
  if (hint.includes("must be approved") || hint.includes("not_approved")) {
    return "not_approved";
  }
  if (hint.includes("without audiences") || hint.includes("empty_audiences")) {
    return "empty_audiences";
  }
  if (hint.includes("pending_classification") || hint.includes("classification is pending")) {
    return "pending_classification";
  }
  if (
    hint.includes("visibility purpose") ||
    hint.includes("faq_display") ||
    hint.includes("kompis_retrieval") ||
    hint.includes("missing_visibility")
  ) {
    return "missing_visibility_purpose";
  }
  return "action_failed";
}
