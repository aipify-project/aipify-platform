/**
 * Publish / Kompis retrieval readiness for Knowledge Evolution articles.
 * Mirrors Core gates in _kel278_assert_publishable and
 * _platform_kompis_filter_knowledge_internal — client/server shared, no SQL.
 */

export type AudienceClassificationStatus =
  | "pending_classification"
  | "classified"
  | "not_applicable";

export type PublishBlockerCode =
  | "empty_audiences"
  | "classification_pending"
  | "missing_visibility_purpose"
  | "not_approved"
  | "missing_kompis_retrieval"
  | "merchant_program_scope_required";

export type PublishReadinessInput = {
  workflow_status?: string | null;
  audiences?: readonly string[] | null;
  visibility_purposes?: readonly string[] | null;
  audience_classification_status?: string | null;
  program_scope?: string | null;
};

export type PublishReadiness = {
  /** Passes _kel278_assert_publishable when status is approved. */
  canPublish: boolean;
  /** True after publish if Core Kompis filter would include the row. */
  kompisRetrievalEligible: boolean;
  /** Would enter Kompis retrieval once published (purposes + classification ok). */
  wouldRetrieveAfterPublish: boolean;
  /** Operator-facing blockers (publish + optional Kompis purpose). */
  blockers: PublishBlockerCode[];
  /** Non-empty audiences stuck as pending — confirm via update_article_audiences. */
  classificationConfirmable: boolean;
};

function asList(values: readonly string[] | null | undefined): string[] {
  if (!values?.length) return [];
  return values.map(String).filter(Boolean);
}

export function evaluatePublishReadiness(input: PublishReadinessInput): PublishReadiness {
  const audiences = asList(input.audiences);
  const purposes = asList(input.visibility_purposes);
  const classification = (input.audience_classification_status ?? "pending_classification").trim();
  const workflow = (input.workflow_status ?? "draft").trim();
  const blockers: PublishBlockerCode[] = [];

  if (audiences.length === 0) {
    blockers.push("empty_audiences");
  }

  if (classification === "pending_classification") {
    blockers.push("classification_pending");
  }

  const hasFaq = purposes.includes("faq_display");
  const hasKompis = purposes.includes("kompis_retrieval");
  if (!hasFaq && !hasKompis) {
    blockers.push("missing_visibility_purpose");
  }

  if (workflow !== "approved" && workflow !== "published") {
    blockers.push("not_approved");
  }

  if (audiences.includes("merchant_sales_partner") && !input.program_scope) {
    blockers.push("merchant_program_scope_required");
  }

  const publishBlockerSet = new Set(
    blockers.filter((code) => code !== "missing_kompis_retrieval"),
  );
  const canPublish = publishBlockerSet.size === 0;

  if (!hasKompis) {
    blockers.push("missing_kompis_retrieval");
  }

  const wouldRetrieveAfterPublish =
    audiences.length > 0 &&
    classification === "classified" &&
    hasKompis &&
    !blockers.includes("merchant_program_scope_required") &&
    (workflow === "approved" || workflow === "published");

  const kompisRetrievalEligible = wouldRetrieveAfterPublish && workflow === "published";

  return {
    canPublish,
    kompisRetrievalEligible,
    wouldRetrieveAfterPublish,
    blockers,
    classificationConfirmable:
      audiences.length > 0 && classification === "pending_classification",
  };
}

/** Purposes used when confirming scope before publish (matches Platform FAQ create). */
export const DEFAULT_PUBLISH_VISIBILITY_PURPOSES = ["faq_display", "kompis_retrieval"] as const;
