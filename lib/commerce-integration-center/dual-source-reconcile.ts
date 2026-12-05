/**
 * Dual-source reconciliation (e.g. Shopify order + Stripe payment).
 * Ambiguity → HOLD for manual review — never double commission.
 */

export type CicSaleSourceRef = {
  providerId: string;
  externalOrderId: string | null;
  externalPaymentId: string | null;
  economicOrderId: string | null;
  netEligibleMinor: number | null;
  currency: string | null;
  paidCaptured: boolean;
};

export type CicReconcileDecision =
  | {
      outcome: "single_canonical";
      economicOrderId: string;
      primaryProviderId: string;
      linkedProviderIds: string[];
    }
  | {
      outcome: "hold_review";
      reason:
        | "ambiguous_mapping"
        | "currency_mismatch"
        | "amount_mismatch"
        | "unpaid_primary"
        | "missing_economic_id";
      sources: CicSaleSourceRef[];
    };

/**
 * Reconcile overlapping provider signals for one purchase.
 * Explicit economicOrderId match required for merge; fuzzy name/email forbidden.
 */
export function reconcileDualSourceSale(
  sources: readonly CicSaleSourceRef[],
): CicReconcileDecision {
  if (sources.length === 0) {
    return {
      outcome: "hold_review",
      reason: "missing_economic_id",
      sources: [],
    };
  }
  if (sources.length === 1) {
    const s = sources[0]!;
    if (!s.economicOrderId || !s.paidCaptured) {
      return {
        outcome: "hold_review",
        reason: s.economicOrderId ? "unpaid_primary" : "missing_economic_id",
        sources: [...sources],
      };
    }
    return {
      outcome: "single_canonical",
      economicOrderId: s.economicOrderId,
      primaryProviderId: s.providerId,
      linkedProviderIds: [],
    };
  }

  const withEco = sources.filter((s) => s.economicOrderId);
  const ecoIds = new Set(withEco.map((s) => s.economicOrderId));
  if (ecoIds.size !== 1 || withEco.length !== sources.length) {
    return {
      outcome: "hold_review",
      reason: "ambiguous_mapping",
      sources: [...sources],
    };
  }

  const currencies = new Set(
    sources.map((s) => s.currency).filter((c): c is string => Boolean(c)),
  );
  if (currencies.size > 1) {
    return {
      outcome: "hold_review",
      reason: "currency_mismatch",
      sources: [...sources],
    };
  }

  const amounts = sources
    .map((s) => s.netEligibleMinor)
    .filter((n): n is number => n != null);
  if (amounts.length >= 2 && new Set(amounts).size > 1) {
    return {
      outcome: "hold_review",
      reason: "amount_mismatch",
      sources: [...sources],
    };
  }

  if (!sources.every((s) => s.paidCaptured)) {
    return {
      outcome: "hold_review",
      reason: "unpaid_primary",
      sources: [...sources],
    };
  }

  const primary =
    sources.find((s) => s.providerId === "shopify") ?? sources[0]!;
  return {
    outcome: "single_canonical",
    economicOrderId: primary.economicOrderId!,
    primaryProviderId: primary.providerId,
    linkedProviderIds: sources
      .map((s) => s.providerId)
      .filter((id) => id !== primary.providerId),
  };
}
