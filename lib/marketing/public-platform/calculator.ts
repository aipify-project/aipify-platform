/**
 * Illustrative Sales Partner revenue calculator — not profit, not guaranteed results.
 * Does not store personal data. Inputs are independent of plan seat caps.
 */

export type PublicSalesPartnerCalculatorInput = {
  sellers: number;
  salesPerSellerPerMonth: number;
  averageOrderValue: number;
  /** Optional merchant commission rate 0–100. */
  commissionPercent?: number | null;
};

export type PublicSalesPartnerCalculatorResult = {
  ok: true;
  grossTurnover: number;
  annualTurnover: number;
  commissionCost: number | null;
  afterCommission: number | null;
  assumptions: {
    sellers: number;
    salesPerSellerPerMonth: number;
    averageOrderValue: number;
    commissionPercent: number | null;
  };
} | {
  ok: false;
  reason: "invalid_input";
};

function finiteNonNegative(value: unknown, max = 1_000_000_000): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max) {
    return null;
  }
  return value;
}

export function computePublicSalesPartnerIllustration(
  input: PublicSalesPartnerCalculatorInput,
): PublicSalesPartnerCalculatorResult {
  const sellers = finiteNonNegative(input.sellers, 100_000);
  const sales = finiteNonNegative(input.salesPerSellerPerMonth, 100_000);
  const aov = finiteNonNegative(input.averageOrderValue, 10_000_000);
  if (sellers == null || sales == null || aov == null) {
    return { ok: false, reason: "invalid_input" };
  }
  if (!Number.isInteger(sellers)) {
    return { ok: false, reason: "invalid_input" };
  }

  let commissionPercent: number | null = null;
  if (input.commissionPercent != null && input.commissionPercent !== undefined) {
    const pct = finiteNonNegative(input.commissionPercent, 100);
    if (pct == null) return { ok: false, reason: "invalid_input" };
    commissionPercent = pct;
  }

  const grossTurnover = sellers * sales * aov;
  const annualTurnover = grossTurnover * 12;
  const commissionCost =
    commissionPercent == null ? null : (grossTurnover * commissionPercent) / 100;
  const afterCommission =
    commissionCost == null ? null : grossTurnover - commissionCost;

  return {
    ok: true,
    grossTurnover,
    annualTurnover,
    commissionCost,
    afterCommission,
    assumptions: {
      sellers,
      salesPerSellerPerMonth: sales,
      averageOrderValue: aov,
      commissionPercent,
    },
  };
}
