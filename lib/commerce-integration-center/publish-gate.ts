/**
 * Mandatory server-side publish gate for merchant products → seller register.
 * Import remains draft; sync must never silently publish.
 * No economic Core writes here — validation only.
 */

import {
  validateProductCommissionDraft,
  type ProductCommissionRegisterDraft,
  type ProductCommissionValidation,
} from "@/lib/sales-partner-commercial-product/product-commission-register";

export type CicPublishGateIssue =
  | "product_name_required"
  | "description_required"
  | "image_required"
  | "price_required"
  | "currency_required"
  | "sales_link_required"
  | "source_product_inactive"
  | "commission_mode_required"
  | "commission_amount_unset"
  | "commission_percent_unset"
  | "commission_bounds_invalid"
  | "eligible_variants_required"
  | "implicit_zero_forbidden"
  | "draft_validation_failed";

export type CicPublishCandidate = {
  draft: Partial<ProductCommissionRegisterDraft>;
  /** Source catalog product must be active at publish time. */
  sourceProductActive: boolean;
  /** Eligible variant external IDs; empty when product has no variants. */
  eligibleVariantIds: readonly string[];
  /** When true, product declares variants and at least one must be selected. */
  requiresVariantSelection: boolean;
};

export type CicPublishGateResult =
  | { ok: true; draft: ProductCommissionRegisterDraft }
  | { ok: false; issues: CicPublishGateIssue[]; draftIssues: string[] };

function mapDraftIssue(code: string): CicPublishGateIssue {
  switch (code) {
    case "product_name_required":
      return "product_name_required";
    case "currency_required":
      return "currency_required";
    case "fixed_amount_unset":
      return "commission_amount_unset";
    case "percent_unset":
      return "commission_percent_unset";
    case "fixed_amount_invalid":
    case "percent_invalid":
      return "commission_bounds_invalid";
    case "sales_page_https_required":
    case "sales_page_scheme_invalid":
      return "sales_link_required";
    default:
      return "draft_validation_failed";
  }
}

/**
 * Validate a single row for publish. Explicit commission required — no implicit zero.
 * Bulk callers should map rows and publish only ok:true results.
 */
export function validateCicProductPublish(
  candidate: CicPublishCandidate,
): CicPublishGateResult {
  const issues: CicPublishGateIssue[] = [];
  const draftIssues: string[] = [];

  if (!candidate.sourceProductActive) {
    issues.push("source_product_inactive");
  }

  const description =
    typeof candidate.draft.shortDescription === "string"
      ? candidate.draft.shortDescription.trim()
      : "";
  if (!description) issues.push("description_required");

  const imageUrl =
    typeof candidate.draft.imageUrl === "string"
      ? candidate.draft.imageUrl.trim()
      : "";
  if (!imageUrl) issues.push("image_required");

  if (
    candidate.draft.referencePriceMajor == null ||
    typeof candidate.draft.referencePriceMajor !== "number" ||
    !Number.isFinite(candidate.draft.referencePriceMajor) ||
    candidate.draft.referencePriceMajor <= 0
  ) {
    issues.push("price_required");
  }

  const salesPage =
    typeof candidate.draft.salesPageUrl === "string"
      ? candidate.draft.salesPageUrl.trim()
      : "";
  if (!salesPage) issues.push("sales_link_required");

  if (candidate.draft.mode !== "fixed" && candidate.draft.mode !== "percent") {
    issues.push("commission_mode_required");
  }

  // No implicit zero: unset is invalid; explicit 0 is allowed only via draft validator.
  if (candidate.draft.mode === "fixed" && candidate.draft.fixedAmountMajor == null) {
    issues.push("commission_amount_unset");
  }
  if (candidate.draft.mode === "percent" && candidate.draft.percentRate == null) {
    issues.push("commission_percent_unset");
  }

  if (candidate.requiresVariantSelection && candidate.eligibleVariantIds.length === 0) {
    issues.push("eligible_variants_required");
  }

  const base: ProductCommissionValidation = validateProductCommissionDraft({
    ...candidate.draft,
    publicationStatus: "published",
    shortDescription: description || candidate.draft.shortDescription,
    imageUrl: imageUrl || candidate.draft.imageUrl,
    salesPageUrl: salesPage || candidate.draft.salesPageUrl,
  });

  if (!base.ok) {
    for (const code of base.issues) {
      draftIssues.push(code);
      const mapped = mapDraftIssue(code);
      if (!issues.includes(mapped)) issues.push(mapped);
    }
    return { ok: false, issues, draftIssues };
  }

  if (issues.length) {
    return { ok: false, issues, draftIssues };
  }

  return { ok: true, draft: base.value };
}

/** Bulk publish: only validated rows pass; failures returned with index. */
export function validateCicProductPublishBulk(
  rows: readonly CicPublishCandidate[],
): {
  published: Array<{ index: number; draft: ProductCommissionRegisterDraft }>;
  failures: Array<{ index: number; issues: CicPublishGateIssue[]; draftIssues: string[] }>;
} {
  const published: Array<{ index: number; draft: ProductCommissionRegisterDraft }> = [];
  const failures: Array<{
    index: number;
    issues: CicPublishGateIssue[];
    draftIssues: string[];
  }> = [];

  rows.forEach((row, index) => {
    const result = validateCicProductPublish(row);
    if (result.ok) published.push({ index, draft: result.draft });
    else failures.push({ index, issues: result.issues, draftIssues: result.draftIssues });
  });

  return { published, failures };
}
