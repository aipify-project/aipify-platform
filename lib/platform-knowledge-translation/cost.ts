import {
  estimateTokensFromChars,
  estimateUsdFromTokens,
} from "@/lib/kompis-document/paid-translation-yes";
import type {
  KnowledgeTranslationCostEstimate,
  KnowledgeTranslationUnitPlan,
} from "./types";

/**
 * Volume/cost estimate from the established Aipify Intelligence tariff.
 * Paid execution stays separately gated by the FAQ/article YES env arm.
 */
export function estimateKnowledgeTranslationCost(
  units: readonly KnowledgeTranslationUnitPlan[],
): KnowledgeTranslationCostEstimate {
  const estimatedInputChars = units.reduce(
    (sum, unit) => sum + Math.max(0, unit.estimatedInputChars),
    0,
  );
  const tokens = estimateTokensFromChars(estimatedInputChars);
  const estimatedTotal = estimateUsdFromTokens(tokens.input, tokens.output);
  return {
    currency: "USD",
    estimatedTotal,
    estimatedUnits: units.length,
    estimatedInputChars,
    basis:
      "Character count of source title+body with the registered Aipify Intelligence translation tariff.",
    uncertaintyNote:
      "Estimate only. Paid FAQ/article execution stays blocked until a scoped owner YES is armed.",
    pricingAvailable: true,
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
