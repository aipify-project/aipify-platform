/**
 * Currency-aware merchant commission math (integer minor units).
 * Distinct from Growth Partners SaaS subscription qualification rules.
 */

export type MerchantCommissionSnapshot =
  | {
      mode: "fixed";
      /** Minor units of commission currency. */
      fixedMinor: number;
      currency: string;
    }
  | {
      mode: "percent";
      /** Basis points of eligible net (10000 = 100%). */
      basisPoints: number;
      currency: string;
    };

export function majorToMinor(major: number, currency: string): number {
  // ISO 4217: most currencies use 2 decimals; JPY/KRW-like zero-decimal not special-cased here yet.
  void currency;
  return Math.round(major * 100);
}

export function minorToMajor(minor: number, currency: string): number {
  void currency;
  return Math.round(minor) / 100;
}

export function computeCommissionMinor(
  snapshot: MerchantCommissionSnapshot,
  eligibleNetMinor: number,
): number {
  if (!Number.isInteger(eligibleNetMinor) || eligibleNetMinor < 0) {
    throw new Error("eligible_net_minor_invalid");
  }
  if (snapshot.mode === "fixed") {
    if (!Number.isInteger(snapshot.fixedMinor) || snapshot.fixedMinor < 0) {
      throw new Error("fixed_minor_invalid");
    }
    return snapshot.fixedMinor;
  }
  if (!Number.isInteger(snapshot.basisPoints) || snapshot.basisPoints < 0 || snapshot.basisPoints > 10000) {
    throw new Error("basis_points_invalid");
  }
  // Round half-up in minor units.
  return Math.round((eligibleNetMinor * snapshot.basisPoints) / 10000);
}

/** Full cancellation reverses full commission; partial refund scales percent, fixed stays until policy YES. */
export function adjustCommissionOnRefund(input: {
  snapshot: MerchantCommissionSnapshot;
  originalEligibleNetMinor: number;
  remainingEligibleNetMinor: number;
  originalCommissionMinor: number;
  fixedPartialPolicy: "defer" | "keep_until_full_cancel";
}): { commissionMinor: number; adjustmentMinor: number; policy: string } {
  const { snapshot, originalEligibleNetMinor, remainingEligibleNetMinor, originalCommissionMinor } =
    input;
  if (remainingEligibleNetMinor <= 0) {
    return {
      commissionMinor: 0,
      adjustmentMinor: -originalCommissionMinor,
      policy: "full_cancel_reverse",
    };
  }
  if (snapshot.mode === "percent") {
    const next = computeCommissionMinor(snapshot, remainingEligibleNetMinor);
    return {
      commissionMinor: next,
      adjustmentMinor: next - originalCommissionMinor,
      policy: "percent_proportional",
    };
  }
  if (input.fixedPartialPolicy === "keep_until_full_cancel") {
    return {
      commissionMinor: originalCommissionMinor,
      adjustmentMinor: 0,
      policy: "fixed_keep_until_full_cancel",
    };
  }
  void originalEligibleNetMinor;
  return {
    commissionMinor: originalCommissionMinor,
    adjustmentMinor: 0,
    policy: "fixed_partial_deferred",
  };
}
