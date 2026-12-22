/**
 * Future-purchase commission policy — canonical IDs and fail-closed evaluation.
 *
 * Reuses existing seller-program attribution and ledger contracts.
 * Does not invent rates, durations, or a parallel commission engine.
 * Missing or invalid policy keeps already approved program behavior and
 * fail-closes NEW future-purchase commission rights.
 */

export const FUTURE_PURCHASE_COMMISSION_MODELS = [
  "first_qualifying_purchase_only",
  "new_products_and_subscriptions",
  "all_qualifying_purchases",
  "valid_seller_link_only",
] as const;

export type FuturePurchaseCommissionModel =
  (typeof FUTURE_PURCHASE_COMMISSION_MODELS)[number];

export const FUTURE_PURCHASE_DURATION_UNITS = ["day", "month", "year"] as const;
export type FuturePurchaseDurationUnit =
  (typeof FUTURE_PURCHASE_DURATION_UNITS)[number];

export const FUTURE_PURCHASE_DURATION_STARTS = [
  "established_relation",
  "first_qualifying_purchase",
] as const;
export type FuturePurchaseDurationStart =
  (typeof FUTURE_PURCHASE_DURATION_STARTS)[number];

export const FUTURE_PURCHASE_RENEWAL_CHOICES = [
  "no_renewal_commission",
  "renewal_after_configured_rule",
] as const;
export type FuturePurchaseRenewalChoice =
  (typeof FUTURE_PURCHASE_RENEWAL_CHOICES)[number];

export type FuturePurchasePolicyStatus =
  | "not_configured"
  | "draft"
  | "published"
  | "invalid";

export type FuturePurchasePolicySnapshot = {
  model: FuturePurchaseCommissionModel | null;
  durationValue: number | null;
  durationUnit: FuturePurchaseDurationUnit | null;
  durationStart: FuturePurchaseDurationStart | null;
  durationOpenEnded: boolean;
  renewalChoice: FuturePurchaseRenewalChoice | null;
  status: FuturePurchasePolicyStatus;
  policyVersion: string | null;
  economicActivation: "not_activated" | "activated";
  persisted: boolean;
};

export type FuturePurchaseEvaluationInput = {
  policy: FuturePurchasePolicySnapshot;
  hasEstablishedAttribution: boolean;
  isFirstQualifyingPurchaseForProgram: boolean;
  isNewCanonicalProductOrSubscription: boolean;
  isRenewalOfSameSubscription: boolean;
  hasValidSellerLinkOnThisPurchase: boolean;
  customerAttributionStillValid: boolean | null;
};

export type FuturePurchaseEvaluation =
  | {
      allowed: true;
      reason:
        | "first_qualifying_purchase"
        | "new_canonical_product"
        | "qualifying_repeat_purchase"
        | "valid_seller_link_purchase"
        | "legacy_approved_policy";
    }
  | {
      allowed: false;
      reason:
        | "not_configured_future_rights"
        | "invalid_policy"
        | "no_established_attribution"
        | "first_purchase_already_qualified"
        | "same_product_or_renewal"
        | "missing_valid_seller_link"
        | "attribution_duration_unknown"
        | "attribution_duration_expired"
        | "renewal_not_configured";
    };

const MODEL_SET = new Set<string>(FUTURE_PURCHASE_COMMISSION_MODELS);
const UNIT_SET = new Set<string>(FUTURE_PURCHASE_DURATION_UNITS);
const START_SET = new Set<string>(FUTURE_PURCHASE_DURATION_STARTS);
const RENEWAL_SET = new Set<string>(FUTURE_PURCHASE_RENEWAL_CHOICES);

export function isFuturePurchaseCommissionModel(
  value: unknown,
): value is FuturePurchaseCommissionModel {
  return typeof value === "string" && MODEL_SET.has(value);
}

export function emptyFuturePurchasePolicySnapshot(): FuturePurchasePolicySnapshot {
  return {
    model: null,
    durationValue: null,
    durationUnit: null,
    durationStart: null,
    durationOpenEnded: false,
    renewalChoice: null,
    status: "not_configured",
    policyVersion: null,
    economicActivation: "not_activated",
    persisted: false,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readPositiveInt(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : null;
}

export function parseFuturePurchasePolicySnapshot(
  raw: unknown,
): FuturePurchasePolicySnapshot {
  const empty = emptyFuturePurchasePolicySnapshot();
  const root = asRecord(raw);
  if (!root) return empty;

  const nested =
    asRecord(root.futurePurchase) ??
    asRecord(root.future_purchase) ??
    asRecord(asRecord(root.policy)?.futurePurchase) ??
    asRecord(asRecord(root.policy)?.future_purchase) ??
    root;

  const modelRaw =
    readString(nested.model) ??
    readString(nested.future_purchase_model) ??
    readString(nested.futurePurchaseModel);
  const statusRaw = (
    readString(nested.status) ??
    readString(nested.future_purchase_status) ??
    ""
  ).toLowerCase();

  if (modelRaw && !isFuturePurchaseCommissionModel(modelRaw)) {
    return {
      ...empty,
      status: "invalid",
      persisted: nested.persisted === true,
      policyVersion: readString(nested.policy_version) ?? readString(nested.policyVersion),
    };
  }

  const durationUnitRaw =
    readString(nested.duration_unit) ?? readString(nested.durationUnit);
  const durationStartRaw =
    readString(nested.duration_start) ?? readString(nested.durationStart);
  const renewalRaw =
    readString(nested.renewal_choice) ?? readString(nested.renewalChoice);
  const durationOpenEnded =
    nested.duration_open_ended === true || nested.durationOpenEnded === true;

  const snapshot: FuturePurchasePolicySnapshot = {
    model: modelRaw && isFuturePurchaseCommissionModel(modelRaw) ? modelRaw : null,
    durationValue:
      readPositiveInt(nested.duration_value) ??
      readPositiveInt(nested.durationValue),
    durationUnit:
      durationUnitRaw && UNIT_SET.has(durationUnitRaw)
        ? (durationUnitRaw as FuturePurchaseDurationUnit)
        : null,
    durationStart:
      durationStartRaw && START_SET.has(durationStartRaw)
        ? (durationStartRaw as FuturePurchaseDurationStart)
        : null,
    durationOpenEnded,
    renewalChoice:
      renewalRaw && RENEWAL_SET.has(renewalRaw)
        ? (renewalRaw as FuturePurchaseRenewalChoice)
        : null,
    status: "not_configured",
    policyVersion:
      readString(nested.policy_version) ?? readString(nested.policyVersion),
    economicActivation:
      nested.economic_activation === "activated" ||
      nested.economicActivation === "activated"
        ? "activated"
        : "not_activated",
    persisted: nested.persisted === true,
  };

  if (!snapshot.model) {
    snapshot.status = statusRaw === "invalid" ? "invalid" : "not_configured";
    return snapshot;
  }

  if (statusRaw === "published") snapshot.status = "published";
  else if (statusRaw === "draft") snapshot.status = "draft";
  else if (statusRaw === "invalid") snapshot.status = "invalid";
  else snapshot.status = snapshot.persisted ? "draft" : "not_configured";

  if (
    snapshot.model === "all_qualifying_purchases" &&
    snapshot.renewalChoice === "renewal_after_configured_rule"
  ) {
    // Renewal commission stays blocked until an approved Core rule exists.
    snapshot.status = snapshot.status === "published" ? "published" : snapshot.status;
  }

  return snapshot;
}

export function futurePurchaseDurationConfigured(
  policy: FuturePurchasePolicySnapshot,
): boolean {
  if (policy.durationOpenEnded) return true;
  return (
    policy.durationValue != null &&
    policy.durationUnit != null &&
    policy.durationStart != null
  );
}

/**
 * Model choice decides which purchases can give commission.
 * Qualification, payment, eligibility, and ledger rules still apply separately.
 */
export function evaluateFuturePurchaseCommissionRight(
  input: FuturePurchaseEvaluationInput,
): FuturePurchaseEvaluation {
  const { policy } = input;

  if (!input.hasEstablishedAttribution) {
    return { allowed: false, reason: "no_established_attribution" };
  }

  if (policy.status === "invalid" || (policy.model && !isFuturePurchaseCommissionModel(policy.model))) {
    return { allowed: false, reason: "invalid_policy" };
  }

  if (!policy.model || policy.status === "not_configured") {
    // Existing programs keep the already approved qualification path.
    return { allowed: true, reason: "legacy_approved_policy" };
  }

  if (policy.status !== "published" || policy.economicActivation !== "activated") {
    if (input.isFirstQualifyingPurchaseForProgram) {
      return { allowed: true, reason: "legacy_approved_policy" };
    }
    return { allowed: false, reason: "not_configured_future_rights" };
  }

  if (!input.isFirstQualifyingPurchaseForProgram) {
    if (input.customerAttributionStillValid == null && !futurePurchaseDurationConfigured(policy)) {
      return { allowed: false, reason: "attribution_duration_unknown" };
    }
    if (input.customerAttributionStillValid === false) {
      return { allowed: false, reason: "attribution_duration_expired" };
    }
  }

  if (input.isRenewalOfSameSubscription) {
    if (
      policy.model === "all_qualifying_purchases" &&
      policy.renewalChoice === "renewal_after_configured_rule"
    ) {
      return { allowed: false, reason: "renewal_not_configured" };
    }
    return { allowed: false, reason: "same_product_or_renewal" };
  }

  switch (policy.model) {
    case "first_qualifying_purchase_only":
      return input.isFirstQualifyingPurchaseForProgram
        ? { allowed: true, reason: "first_qualifying_purchase" }
        : { allowed: false, reason: "first_purchase_already_qualified" };
    case "new_products_and_subscriptions":
      if (input.isFirstQualifyingPurchaseForProgram) {
        return { allowed: true, reason: "first_qualifying_purchase" };
      }
      return input.isNewCanonicalProductOrSubscription
        ? { allowed: true, reason: "new_canonical_product" }
        : { allowed: false, reason: "same_product_or_renewal" };
    case "all_qualifying_purchases":
      return input.isFirstQualifyingPurchaseForProgram
        ? { allowed: true, reason: "first_qualifying_purchase" }
        : { allowed: true, reason: "qualifying_repeat_purchase" };
    case "valid_seller_link_only":
      return input.hasValidSellerLinkOnThisPurchase
        ? { allowed: true, reason: "valid_seller_link_purchase" }
        : { allowed: false, reason: "missing_valid_seller_link" };
    default:
      return { allowed: false, reason: "invalid_policy" };
  }
}

export const FUTURE_PURCHASE_COMMISSION_CORE = {
  getMerchant: "get_sales_partner_future_purchase_commission_policy",
  upsertMerchant: "upsert_sales_partner_future_purchase_commission_policy",
  getAipify: "get_csp_future_purchase_commission_policy",
  upsertAipify: "upsert_csp_future_purchase_commission_policy",
  sqlCandidate:
    "docs/platform/sql-candidates/sales_partner_future_purchase_commission_v1.sql",
  rollbackSqlCandidate:
    "docs/platform/sql-candidates/sales_partner_future_purchase_commission_v1_rollback.sql",
} as const;
