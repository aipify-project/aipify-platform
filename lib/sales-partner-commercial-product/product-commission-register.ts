/**
 * Merchant product-specific commission register (Sales Partner paid program).
 * Distinct from Growth Partners / Aipify catalog SKUs and from merchant-wide-only rules.
 * Persist fail-closed until Core product-commission writers are YES-applied
 * and Staging merchant gates + PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED are on.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";
import type { MerchantProductVariantsState } from "./merchant-product-variants";
import {
  emptyMerchantProductVariants,
  parseMerchantProductVariants,
  validateMerchantProductVariants,
} from "./merchant-product-variants";

export type ProductCommissionMode = "fixed" | "percent";

export type ProductEarningTrigger =
  | "first_confirmed_payment"
  | "second_distinct_paid_period"
  | "every_qualifying_payment";

export type ProductCommissionPublicationStatus =
  | "draft"
  | "published"
  | "archived"
  | "excluded";

export type ProductMappingStatus =
  | "unmapped"
  | "mapped_product"
  | "mapped_variant"
  | "conflict"
  | "needs_mapping";

export type ProductCommissionScopeMode =
  | "general_only"
  | "product_only"
  | "combined";

/** Owner-approved product commission draft (APP form). */
export type ProductCommissionRegisterDraft = {
  productName: string;
  /** Reference/display selling price only — never authority for paid amount. */
  referencePriceMajor: number | null;
  currency: string;
  mode: ProductCommissionMode;
  /**
   * Fixed major units. null = unset (invalid for fixed mode).
   * Explicit 0 is allowed and distinct from unset.
   */
  fixedAmountMajor: number | null;
  /**
   * Percentage 0–100. null = unset.
   * Explicit 0 is allowed and distinct from unset.
   */
  percentRate: number | null;
  earningTrigger: ProductEarningTrigger;
  /**
   * First paid period that earns under every_qualifying_payment.
   * Ignored for one-time triggers. Default 1.
   */
  recurringStartPeriod: number;
  /**
   * Max earning periods under every_qualifying_payment.
   * null = unlimited. Ignored for one-time triggers.
   */
  recurringMaxPeriods: number | null;
  /** Provider namespace required when external IDs are set. */
  providerNamespace: string | null;
  externalProductId: string | null;
  externalVariantId: string | null;
  salesPageUrl: string | null;
  shortDescription: string | null;
  imageUrl: string | null;
  /** null = inherit general / manual review; 0 = immediate eligibility after verification. */
  approvalDelayDays: number | null;
  manualApprovalRequired: boolean;
  /** Product is subscription-capable; required for second_period / recurring triggers. */
  isSubscriptionProduct: boolean;
  publicationStatus: ProductCommissionPublicationStatus;
  /** Explicit exclusion from general fallback when scope is combined. */
  excludeFromGeneralFallback: boolean;
  /** Option dimensions + explicit sellable variants (never auto-expanded on save). */
  variants?: MerchantProductVariantsState;
};

export type ProductCommissionValidation =
  | { ok: true; value: ProductCommissionRegisterDraft; mappingStatus: ProductMappingStatus }
  | { ok: false; issues: string[] };

export type ProductCommissionPreview = {
  /** Reference-only calculation before taxes/other costs. */
  labeledAsReference: true;
  sellerCommissionMajor: number | null;
  remainingAfterCommissionMajor: number | null;
  usesReferencePriceNotPaidNet: true;
};

const PRODUCT_COMMISSION_REGISTER_WRITES_COMPILE = false;
export const PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED",
  PRODUCT_COMMISSION_REGISTER_WRITES_COMPILE,
);

/** Documented deterministic quantity policy pending owner YES for alternatives. */
export const PRODUCT_FIXED_QUANTITY_POLICY =
  "fixed_per_qualifying_line_times_quantity" as const;

export const PRODUCT_GENERAL_FIXED_ORDER_POLICY =
  "general_fixed_once_per_order_not_per_line" as const;

export function defaultProductCommissionDraft(): ProductCommissionRegisterDraft {
  return {
    productName: "",
    referencePriceMajor: null,
    currency: "NOK",
    mode: "fixed",
    fixedAmountMajor: null,
    percentRate: null,
    earningTrigger: "first_confirmed_payment",
    recurringStartPeriod: 1,
    recurringMaxPeriods: null,
    providerNamespace: null,
    externalProductId: null,
    externalVariantId: null,
    salesPageUrl: null,
    shortDescription: null,
    imageUrl: null,
    approvalDelayDays: null,
    manualApprovalRequired: true,
    isSubscriptionProduct: false,
    publicationStatus: "draft",
    excludeFromGeneralFallback: false,
    variants: emptyMerchantProductVariants(),
  };
}

/**
 * Lightweight duplicate-from-template: presentation only.
 * Fresh draft identity — never copies Stripe/provider mappings, sales links,
 * commission amounts, or publication/history state.
 */
export function duplicateProductCommissionPresentationDraft(
  source: ProductCommissionRegisterDraft,
  opts?: { nameSuffix?: string },
): ProductCommissionRegisterDraft {
  const base = defaultProductCommissionDraft();
  const suffix = (opts?.nameSuffix ?? " (copy)").trim() || " (copy)";
  const name = source.productName.trim();
  return {
    ...base,
    productName: name ? `${name}${suffix}` : suffix.trim(),
    shortDescription: source.shortDescription,
    imageUrl: source.imageUrl,
    currency: source.currency?.trim() ? source.currency.trim().toUpperCase() : base.currency,
    isSubscriptionProduct: source.isSubscriptionProduct === true,
    publicationStatus: "draft",
    providerNamespace: null,
    externalProductId: null,
    externalVariantId: null,
    salesPageUrl: null,
    fixedAmountMajor: null,
    percentRate: null,
    mode: "fixed",
    referencePriceMajor: null,
    variants: emptyMerchantProductVariants(),
  };
}

/** Activate for new seller offers (published). Does not mutate Core until writers are on. */
export function activateProductCommissionDraft(
  draft: ProductCommissionRegisterDraft,
): ProductCommissionRegisterDraft {
  return { ...draft, publicationStatus: "published" };
}

/**
 * Deactivate new offers without deleting history.
 * Archived = stop new promotions; existing attributed sales remain.
 */
export function deactivateProductCommissionDraft(
  draft: ProductCommissionRegisterDraft,
): ProductCommissionRegisterDraft {
  return { ...draft, publicationStatus: "archived" };
}

function isHttpsUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function resolveMappingStatus(draft: {
  providerNamespace: string | null;
  externalProductId: string | null;
  externalVariantId: string | null;
}): ProductMappingStatus {
  if (!draft.providerNamespace) {
    if (draft.externalProductId || draft.externalVariantId) return "conflict";
    return "unmapped";
  }
  if (draft.externalVariantId) return "mapped_variant";
  if (draft.externalProductId) return "mapped_product";
  return "needs_mapping";
}

export function validateProductCommissionDraft(
  input: Partial<ProductCommissionRegisterDraft>,
  opts?: { requireHttpsSalesPage?: boolean },
): ProductCommissionValidation {
  const issues: string[] = [];
  const requireHttps = opts?.requireHttpsSalesPage !== false;

  const productName = (input.productName ?? "").trim();
  if (!productName || productName.length > 200) issues.push("product_name_required");

  const currency =
    typeof input.currency === "string" && /^[A-Za-z]{3}$/.test(input.currency.trim())
      ? input.currency.trim().toUpperCase()
      : "";
  if (!currency) issues.push("currency_required");

  const mode: ProductCommissionMode = input.mode === "percent" ? "percent" : "fixed";

  let fixedAmountMajor: number | null = null;
  let percentRate: number | null = null;

  if (mode === "fixed") {
    if (input.fixedAmountMajor === null || input.fixedAmountMajor === undefined) {
      issues.push("fixed_amount_unset");
    } else if (
      typeof input.fixedAmountMajor !== "number" ||
      !Number.isFinite(input.fixedAmountMajor) ||
      input.fixedAmountMajor < 0 ||
      input.fixedAmountMajor > 1_000_000
    ) {
      issues.push("fixed_amount_invalid");
    } else {
      fixedAmountMajor = Math.round(input.fixedAmountMajor * 100) / 100;
    }
  } else if (input.percentRate === null || input.percentRate === undefined) {
    issues.push("percent_unset");
  } else if (
    typeof input.percentRate !== "number" ||
    !Number.isFinite(input.percentRate) ||
    input.percentRate < 0 ||
    input.percentRate > 100
  ) {
    issues.push("percent_invalid");
  } else {
    percentRate = Math.round(input.percentRate * 100) / 100;
  }

  const referencePriceMajor =
    input.referencePriceMajor == null
      ? null
      : typeof input.referencePriceMajor === "number" &&
          Number.isFinite(input.referencePriceMajor) &&
          input.referencePriceMajor >= 0
        ? Math.round(input.referencePriceMajor * 100) / 100
        : null;
  if (input.referencePriceMajor != null && referencePriceMajor == null) {
    issues.push("reference_price_invalid");
  }

  const earningTrigger: ProductEarningTrigger =
    input.earningTrigger === "second_distinct_paid_period" ||
    input.earningTrigger === "every_qualifying_payment"
      ? input.earningTrigger
      : "first_confirmed_payment";

  const recurringStartPeriod =
    typeof input.recurringStartPeriod === "number" &&
    Number.isInteger(input.recurringStartPeriod) &&
    input.recurringStartPeriod >= 1
      ? input.recurringStartPeriod
      : 1;
  if (
    input.recurringStartPeriod != null &&
    (typeof input.recurringStartPeriod !== "number" ||
      !Number.isInteger(input.recurringStartPeriod) ||
      input.recurringStartPeriod < 1)
  ) {
    issues.push("recurring_start_period_invalid");
  }

  const recurringMaxPeriods =
    input.recurringMaxPeriods == null
      ? null
      : typeof input.recurringMaxPeriods === "number" &&
          Number.isInteger(input.recurringMaxPeriods) &&
          input.recurringMaxPeriods >= 1
        ? input.recurringMaxPeriods
        : null;
  if (input.recurringMaxPeriods != null && recurringMaxPeriods == null) {
    issues.push("recurring_max_periods_invalid");
  }

  const isSubscriptionProduct = input.isSubscriptionProduct === true;
  if (
    (earningTrigger === "second_distinct_paid_period" ||
      earningTrigger === "every_qualifying_payment") &&
    !isSubscriptionProduct
  ) {
    issues.push("subscription_required_for_trigger");
  }

  const providerNamespace =
    typeof input.providerNamespace === "string" && input.providerNamespace.trim()
      ? input.providerNamespace.trim().toLowerCase()
      : null;
  const externalProductId =
    typeof input.externalProductId === "string" && input.externalProductId.trim()
      ? input.externalProductId.trim()
      : null;
  const externalVariantId =
    typeof input.externalVariantId === "string" && input.externalVariantId.trim()
      ? input.externalVariantId.trim()
      : null;

  if ((externalProductId || externalVariantId) && !providerNamespace) {
    issues.push("provider_namespace_required");
  }

  let salesPageUrl: string | null = null;
  if (typeof input.salesPageUrl === "string" && input.salesPageUrl.trim()) {
    const raw = input.salesPageUrl.trim();
    if (requireHttps && !isHttpsUrl(raw)) issues.push("sales_page_https_required");
    else if (!/^https?:\/\//i.test(raw)) issues.push("sales_page_scheme_invalid");
    else salesPageUrl = raw;
  }

  let imageUrl: string | null = null;
  if (typeof input.imageUrl === "string" && input.imageUrl.trim()) {
    const raw = input.imageUrl.trim();
    if (requireHttps && !isHttpsUrl(raw)) issues.push("image_https_required");
    else imageUrl = raw;
  }

  const approvalDelayDays =
    input.approvalDelayDays == null
      ? null
      : Number.isInteger(input.approvalDelayDays) &&
          input.approvalDelayDays >= 0 &&
          input.approvalDelayDays <= 365
        ? input.approvalDelayDays
        : null;
  if (input.approvalDelayDays != null && approvalDelayDays == null) {
    issues.push("approval_delay_invalid");
  }

  const publicationStatus: ProductCommissionPublicationStatus =
    input.publicationStatus === "published" ||
    input.publicationStatus === "archived" ||
    input.publicationStatus === "excluded"
      ? input.publicationStatus
      : "draft";

  const variants = parseMerchantProductVariants(
    (input as ProductCommissionRegisterDraft).variants ?? emptyMerchantProductVariants(),
  );
  issues.push(...validateMerchantProductVariants(variants));

  if (issues.length) return { ok: false, issues };

  const value: ProductCommissionRegisterDraft = {
    productName,
    referencePriceMajor,
    currency,
    mode,
    fixedAmountMajor,
    percentRate,
    earningTrigger,
    recurringStartPeriod,
    recurringMaxPeriods,
    providerNamespace,
    externalProductId,
    externalVariantId,
    salesPageUrl,
    shortDescription:
      typeof input.shortDescription === "string" ? input.shortDescription.trim().slice(0, 500) : null,
    imageUrl,
    approvalDelayDays,
    manualApprovalRequired: input.manualApprovalRequired !== false,
    isSubscriptionProduct,
    publicationStatus,
    excludeFromGeneralFallback: input.excludeFromGeneralFallback === true,
    variants,
  };

  return {
    ok: true,
    value,
    mappingStatus: resolveMappingStatus(value),
  };
}

/** Reference preview — uses reference price, never paid net. */
export function previewProductCommission(
  draft: ProductCommissionRegisterDraft,
): ProductCommissionPreview {
  const ref = draft.referencePriceMajor;
  if (ref == null) {
    return {
      labeledAsReference: true,
      sellerCommissionMajor: null,
      remainingAfterCommissionMajor: null,
      usesReferencePriceNotPaidNet: true,
    };
  }
  let commission: number | null = null;
  if (draft.mode === "fixed" && draft.fixedAmountMajor != null) {
    commission = draft.fixedAmountMajor;
  } else if (draft.mode === "percent" && draft.percentRate != null) {
    commission = Math.round(((ref * draft.percentRate) / 100) * 100) / 100;
  }
  if (commission == null) {
    return {
      labeledAsReference: true,
      sellerCommissionMajor: null,
      remainingAfterCommissionMajor: null,
      usesReferencePriceNotPaidNet: true,
    };
  }
  return {
    labeledAsReference: true,
    sellerCommissionMajor: commission,
    remainingAfterCommissionMajor: Math.round((ref - commission) * 100) / 100,
    usesReferencePriceNotPaidNet: true,
  };
}

/** Owner example fixture only — never seed Production. */
export const PRODUCT_COMMISSION_EXAMPLE_FIXTURE = {
  productName: "Generic product",
  referencePriceMajor: 5000,
  currency: "NOK",
  mode: "fixed" as const,
  fixedAmountMajor: 2500,
  earningTrigger: "first_confirmed_payment" as const,
  remainingReferenceMajor: 2500,
} as const;

export function detectDuplicateProductMappings(
  rows: Array<{
    id: string;
    providerNamespace: string | null;
    externalProductId: string | null;
    externalVariantId: string | null;
    publicationStatus: ProductCommissionPublicationStatus;
  }>,
): string[] {
  const conflicts: string[] = [];
  const seenVariant = new Map<string, string>();
  const seenProduct = new Map<string, string>();
  for (const row of rows) {
    if (row.publicationStatus === "archived") continue;
    if (!row.providerNamespace) continue;
    if (row.externalVariantId) {
      const key = `${row.providerNamespace}|v|${row.externalVariantId}`;
      const prior = seenVariant.get(key);
      if (prior && prior !== row.id) conflicts.push(`variant_conflict:${key}`);
      else seenVariant.set(key, row.id);
    } else if (row.externalProductId) {
      const key = `${row.providerNamespace}|p|${row.externalProductId}`;
      const prior = seenProduct.get(key);
      if (prior && prior !== row.id) conflicts.push(`product_conflict:${key}`);
      else seenProduct.set(key, row.id);
    }
  }
  return conflicts;
}
