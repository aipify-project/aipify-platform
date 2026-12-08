import type {
  KnowledgeTranslationCostEstimate,
  KnowledgeTranslationUnitPlan,
} from "./types";

/**
 * Cost estimate — never invent prices.
 * Until an authoritative usage/pricing contract is wired, pricingAvailable=false
 * and paid starts must be blocked.
 */
export function estimateKnowledgeTranslationCost(
  units: readonly KnowledgeTranslationUnitPlan[],
): KnowledgeTranslationCostEstimate {
  const estimatedInputChars = units.reduce(
    (sum, unit) => sum + Math.max(0, unit.estimatedInputChars),
    0,
  );
  return {
    currency: "USD",
    estimatedTotal: null,
    estimatedUnits: units.length,
    estimatedInputChars,
    basis: "Character count of Norwegian source title+body only. No authoritative model tariff is registered for knowledge_translation yet.",
    uncertaintyNote:
      "Estimated total is unavailable until Platform registers a knowledge_translation usage tariff. Paid mass runs stay blocked.",
    pricingAvailable: false,
  };
}

export function assertPaidTranslationStartAllowed(cost: KnowledgeTranslationCostEstimate): {
  ok: true;
} | { ok: false; code: "pricing_unavailable" | "empty_plan" } {
  if (cost.estimatedUnits <= 0) return { ok: false, code: "empty_plan" };
  if (!cost.pricingAvailable || cost.estimatedTotal == null) {
    return { ok: false, code: "pricing_unavailable" };
  }
  return { ok: true };
}
