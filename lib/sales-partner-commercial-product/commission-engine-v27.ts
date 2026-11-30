/**
 * Versioned merchant commission evaluation for verified paid lines.
 * Does not mutate Growth Partners. Does not invent FX. Fail closed on ambiguity.
 */

import {
  computeCommissionMinor,
  majorToMinor,
  type MerchantCommissionSnapshot,
} from "./merchant-commission-math";
import type { MerchantCommissionRuleDraft } from "./commission-rules";
import {
  resolveLineCommissionRule,
  type PrecedenceDecision,
  type ProductRuleRow,
} from "./commission-rule-precedence";
import type {
  ProductCommissionRegisterDraft,
  ProductCommissionScopeMode,
} from "./product-commission-register";
import {
  PRODUCT_FIXED_QUANTITY_POLICY,
  PRODUCT_GENERAL_FIXED_ORDER_POLICY,
} from "./product-commission-register";
import type { ConversionLineDraft } from "./conversion-contract-v27";

export type LedgerCommissionStatus =
  | "registered"
  | "pending"
  | "earned"
  | "paid"
  | "rejected"
  | "reversed";

export type EvaluatedLineCommission = {
  lineIndex: number;
  decision: PrecedenceDecision;
  eligibleNetMinor: number;
  commissionMinor: number | null;
  currency: string;
  snapshot: MerchantCommissionSnapshot | null;
  quantityApplied: number;
  blockedReason: string | null;
};

function toSnapshot(
  rule: ProductCommissionRegisterDraft | MerchantCommissionRuleDraft,
  currency: string,
): MerchantCommissionSnapshot | null {
  if ("percentRate" in rule || "fixedAmountMajor" in rule) {
    const product = rule as ProductCommissionRegisterDraft;
    if (product.mode === "fixed") {
      if (product.fixedAmountMajor == null) return null;
      if (product.currency !== currency) return null;
      return {
        mode: "fixed",
        fixedMinor: majorToMinor(product.fixedAmountMajor, currency),
        currency,
      };
    }
    if (product.percentRate == null) return null;
    return {
      mode: "percent",
      basisPoints: Math.round(product.percentRate * 100),
      currency,
    };
  }
  const general = rule as MerchantCommissionRuleDraft;
  if (general.mode === "fixed") {
    if (general.fixedAmountMajor == null || !general.currency) return null;
    if (general.currency !== currency) return null;
    return {
      mode: "fixed",
      fixedMinor: majorToMinor(general.fixedAmountMajor, currency),
      currency,
    };
  }
  if (general.percentOfEligible == null) return null;
  return {
    mode: "percent",
    basisPoints: Math.round(general.percentOfEligible * 100),
    currency,
  };
}

/**
 * Evaluate commissions for verified paid lines.
 * Clicked product A / bought product B → uses B's line IDs only.
 */
export function evaluateOrderCommissions(input: {
  scopeMode: ProductCommissionScopeMode;
  generalFallbackEnabled: boolean;
  providerNamespace: string;
  lines: ConversionLineDraft[];
  productRules: ProductRuleRow[];
  generalRule: MerchantCommissionRuleDraft | null;
  /** Tracks whether general fixed already applied for this order. */
  generalFixedAlreadyApplied?: boolean;
}): {
  lines: EvaluatedLineCommission[];
  generalFixedOrderPolicy: typeof PRODUCT_GENERAL_FIXED_ORDER_POLICY;
  fixedQuantityPolicy: typeof PRODUCT_FIXED_QUANTITY_POLICY;
} {
  let generalFixedUsed = input.generalFixedAlreadyApplied === true;
  const out: EvaluatedLineCommission[] = [];

  for (const [lineIndex, line] of input.lines.entries()) {
    const decision = resolveLineCommissionRule({
      scopeMode: input.scopeMode,
      line: {
        providerNamespace: input.providerNamespace,
        externalProductId: line.providerProductId,
        externalVariantId: line.providerVariantId,
      },
      productRules: input.productRules,
      generalRule: input.generalRule,
      generalFallbackEnabled: input.generalFallbackEnabled,
    });

    if (!decision.rule || decision.source === "excluded" || decision.source === "unmapped") {
      out.push({
        lineIndex,
        decision,
        eligibleNetMinor: line.eligibleNetMinor,
        commissionMinor: null,
        currency: line.currency,
        snapshot: null,
        quantityApplied: line.quantity,
        blockedReason: decision.reason,
      });
      continue;
    }

    const snapshot = toSnapshot(decision.rule, line.currency);
    if (!snapshot) {
      out.push({
        lineIndex,
        decision,
        eligibleNetMinor: line.eligibleNetMinor,
        commissionMinor: null,
        currency: line.currency,
        snapshot: null,
        quantityApplied: line.quantity,
        blockedReason: "currency_or_rule_snapshot_invalid",
      });
      continue;
    }

    if (decision.source === "general" && snapshot.mode === "fixed") {
      if (generalFixedUsed) {
        out.push({
          lineIndex,
          decision,
          eligibleNetMinor: line.eligibleNetMinor,
          commissionMinor: 0,
          currency: line.currency,
          snapshot,
          quantityApplied: line.quantity,
          blockedReason: "general_fixed_already_applied_once_per_order",
        });
        continue;
      }
      generalFixedUsed = true;
      const commissionMinor = computeCommissionMinor(snapshot, line.eligibleNetMinor);
      if (commissionMinor > line.eligibleNetMinor) {
        out.push({
          lineIndex,
          decision,
          eligibleNetMinor: line.eligibleNetMinor,
          commissionMinor: null,
          currency: line.currency,
          snapshot,
          quantityApplied: line.quantity,
          blockedReason: "commission_exceeds_eligible_fail_closed",
        });
        continue;
      }
      out.push({
        lineIndex,
        decision,
        eligibleNetMinor: line.eligibleNetMinor,
        commissionMinor,
        currency: line.currency,
        snapshot,
        quantityApplied: 1,
        blockedReason: null,
      });
      continue;
    }

    let commissionMinor: number;
    if (snapshot.mode === "fixed" && decision.source !== "general") {
      // Documented policy: fixed × quantity for product/variant line rules.
      commissionMinor = computeCommissionMinor(snapshot, line.eligibleNetMinor) * line.quantity;
    } else {
      commissionMinor = computeCommissionMinor(snapshot, line.eligibleNetMinor);
    }

    if (commissionMinor > line.eligibleNetMinor) {
      out.push({
        lineIndex,
        decision,
        eligibleNetMinor: line.eligibleNetMinor,
        commissionMinor: null,
        currency: line.currency,
        snapshot,
        quantityApplied: line.quantity,
        blockedReason: "commission_exceeds_eligible_fail_closed",
      });
      continue;
    }

    out.push({
      lineIndex,
      decision,
      eligibleNetMinor: line.eligibleNetMinor,
      commissionMinor,
      currency: line.currency,
      snapshot,
      quantityApplied: line.quantity,
      blockedReason: null,
    });
  }

  return {
    lines: out,
    generalFixedOrderPolicy: PRODUCT_GENERAL_FIXED_ORDER_POLICY,
    fixedQuantityPolicy: PRODUCT_FIXED_QUANTITY_POLICY,
  };
}

/** 5000 NOK paid eligible / 2500 fixed → once. */
export function exampleVerifiedFixedCreditMinor(): {
  eligibleNetMinor: number;
  commissionMinor: number;
  currency: string;
} {
  const snapshot: MerchantCommissionSnapshot = {
    mode: "fixed",
    fixedMinor: 250_000,
    currency: "NOK",
  };
  const eligibleNetMinor = 500_000;
  return {
    eligibleNetMinor,
    commissionMinor: computeCommissionMinor(snapshot, eligibleNetMinor),
    currency: "NOK",
  };
}
