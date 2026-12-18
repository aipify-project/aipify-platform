/**
 * Merchant-order commission rules for tenant_commercial programs.
 * Distinct from Growth Partners / Aipify subscription qualification rules.
 * Persist fail-closed until Core commission-rule writer is authorized.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";
import { normalizeIso4217Currency } from "./iso-4217-currency";

export type MerchantCommissionMode = "fixed" | "percent";

export type MerchantCommissionRuleDraft = {
  mode: MerchantCommissionMode;
  /** Fixed major units per qualifying order (not per item). */
  fixedAmountMajor: number | null;
  currency: string | null;
  /** Percentage of eligible net (excl. VAT/shipping) 0–100. */
  percentOfEligible: number | null;
  /** Optional owner-chosen approval delay days; null = manual review only. */
  approvalDelayDays: number | null;
  exampleOrderNetMajor: number;
};

export type MerchantCommissionRuleValidation =
  | { ok: true; value: MerchantCommissionRuleDraft }
  | { ok: false; issues: string[] };

export function defaultMerchantCommissionRuleDraft(): MerchantCommissionRuleDraft {
  return {
    mode: "fixed",
    fixedAmountMajor: null,
    currency: null,
    percentOfEligible: null,
    approvalDelayDays: null,
    exampleOrderNetMajor: 1000,
  };
}

export function validateMerchantCommissionRuleDraft(
  input: Partial<MerchantCommissionRuleDraft>,
): MerchantCommissionRuleValidation {
  const issues: string[] = [];
  const mode = input.mode === "percent" ? "percent" : "fixed";
  const currency = normalizeIso4217Currency(input.currency);
  if (typeof input.currency === "string" && input.currency.trim() && !currency) {
    issues.push("currency_invalid");
  }
  const example =
    typeof input.exampleOrderNetMajor === "number" && input.exampleOrderNetMajor > 0
      ? input.exampleOrderNetMajor
      : 1000;

  let fixedAmountMajor: number | null = null;
  let percentOfEligible: number | null = null;

  if (mode === "fixed") {
    if (typeof input.fixedAmountMajor !== "number" || !(input.fixedAmountMajor > 0)) {
      issues.push("fixed_amount_required");
    } else if (!Number.isFinite(input.fixedAmountMajor) || input.fixedAmountMajor > 1_000_000) {
      issues.push("fixed_amount_out_of_bounds");
    } else {
      fixedAmountMajor = Math.round(input.fixedAmountMajor * 100) / 100;
    }
    if (!currency) issues.push("currency_required");
  } else {
    if (typeof input.percentOfEligible !== "number" || !(input.percentOfEligible > 0)) {
      issues.push("percent_required");
    } else if (input.percentOfEligible > 100) {
      issues.push("percent_out_of_bounds");
    } else {
      percentOfEligible = Math.round(input.percentOfEligible * 100) / 100;
    }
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

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    value: {
      mode,
      fixedAmountMajor,
      currency: mode === "fixed" ? currency : currency,
      percentOfEligible,
      approvalDelayDays,
      exampleOrderNetMajor: example,
    },
  };
}

export function exampleCommissionMajor(rule: MerchantCommissionRuleDraft): number | null {
  if (rule.mode === "fixed") return rule.fixedAmountMajor;
  if (rule.mode === "percent" && rule.percentOfEligible != null) {
    return Math.round(((rule.exampleOrderNetMajor * rule.percentOfEligible) / 100) * 100) / 100;
  }
  return null;
}

/** Compile-time fail-closed; Staging may enable only after Y6 + AIPIFY_CORE_ENV=staging. */
const MERCHANT_COMMISSION_RULE_WRITES_COMPILE = false;

export const MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "MERCHANT_COMMISSION_RULE_WRITES_ACTIVATED",
  MERCHANT_COMMISSION_RULE_WRITES_COMPILE,
);
