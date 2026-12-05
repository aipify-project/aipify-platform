/**
 * OpenAI translation provider integration prep — routes via Aipify Intelligence.
 * PAID_API_CALLS=NO until exact owner YES + secret + budget.
 */

import { selectModelProfile } from "@/lib/intelligence/router";
import type { IntelligenceTask } from "@/lib/intelligence/tasks";
import {
  TRANSLATION_ADAPTER_POLICY,
  estimateTranslationBatch,
  type TranslationBatchRequest,
} from "./translation-adapter";
import type { TranslationJobEstimate } from "./types";

/** Extends Intelligence tasks without mutating shipped profiles until YES. */
export const TRANSLATION_INTELLIGENCE_TASK = "content_translation" as const satisfies string;

export type TranslationProviderModelCard = {
  profileId: string;
  providerModelId: string;
  role: "recommended_cost_effective" | "stronger_quality" | "budget_nano";
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  notes: string;
  priceAsOf: string;
  sourceUrl: string;
};

/**
 * Documented OpenAI API pricing (standard tier) as of 2026-12-05 from
 * https://developers.openai.com/api/docs/pricing — verify before any paid YES.
 * Customers purchase Aipify; provider brands stay out of customer UI.
 */
export const TRANSLATION_PROVIDER_MODEL_CARDS: TranslationProviderModelCard[] = [
  {
    profileId: "aipify-translation-fast",
    providerModelId: "gpt-4o-mini",
    role: "recommended_cost_effective",
    inputUsdPer1M: 0.15,
    outputUsdPer1M: 0.6,
    notes: "Default for ordinary UI/FAQ string batches; structured outputs supported.",
    priceAsOf: "2026-12-05",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    profileId: "aipify-translation-nano",
    providerModelId: "gpt-5-nano",
    role: "budget_nano",
    inputUsdPer1M: 0.05,
    outputUsdPer1M: 0.4,
    notes: "Optional ultra-low-cost for short keys; validate quality before Production.",
    priceAsOf: "2026-12-05",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
  {
    profileId: "aipify-translation-quality",
    providerModelId: "gpt-5-mini",
    role: "stronger_quality",
    inputUsdPer1M: 0.25,
    outputUsdPer1M: 2.0,
    notes: "Harder legal/marketing copy after human review gate; not default.",
    priceAsOf: "2026-12-05",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
  },
];

export const TRANSLATION_PROVIDER_POLICY = {
  paidCallsAllowed: false as const,
  requiresOwnerYes: true,
  requiresServerSecret: true,
  secretNameSuggested: "AIPIFY_OPENAI_API_KEY",
  neverExposeProviderInCustomerUi: true,
  coordinateWithAgent5: true,
  batch: {
    maxUnitsPerChunk: 40,
    dryRunRequiredBeforePaid: true,
    idempotencyKey: "source_hash+target_locale+namespace+key",
    dailyBudgetUsdDefault: 25,
    monthlyBudgetUsdDefault: 250,
    stopAtBudget: true,
  },
} as const;

/** Rough estimate: ~120 tokens in + ~140 tokens out per short UI entry. */
export function estimatePaidCostPer1000Entries(model = TRANSLATION_PROVIDER_MODEL_CARDS[0]): {
  modelId: string;
  assumedInputTokensPerEntry: number;
  assumedOutputTokensPerEntry: number;
  estimatedUsdPer1000: number;
  currency: "USD";
  priceAsOf: string;
} {
  const card = model ?? TRANSLATION_PROVIDER_MODEL_CARDS[0]!;
  const inTok = 120;
  const outTok = 140;
  const usd =
    (1000 * inTok * card.inputUsdPer1M) / 1_000_000 +
    (1000 * outTok * card.outputUsdPer1M) / 1_000_000;
  return {
    modelId: card.providerModelId,
    assumedInputTokensPerEntry: inTok,
    assumedOutputTokensPerEntry: outTok,
    estimatedUsdPer1000: Math.round(usd * 10000) / 10000,
    currency: "USD",
    priceAsOf: card.priceAsOf,
  };
}

export function selectTranslationModelProfile(): {
  selected: ReturnType<typeof selectModelProfile>;
  recommendedProviderModelId: string;
  paidCallsAllowed: false;
} {
  // Reuse balanced/fast profiles until translation task is registered in Core profiles via YES.
  const selected =
    selectModelProfile({ task: "support_response" as IntelligenceTask }) ??
    selectModelProfile({ task: "email_draft" as IntelligenceTask });
  return {
    selected,
    recommendedProviderModelId: TRANSLATION_PROVIDER_MODEL_CARDS[0]!.providerModelId,
    paidCallsAllowed: false,
  };
}

export function prepareTranslationProviderEstimate(
  request: TranslationBatchRequest,
): TranslationJobEstimate & {
  provider: {
    recommendedModelId: string;
    estimatedUsdPer1000: number;
    paidCallsAllowed: false;
  };
} {
  const base = estimateTranslationBatch(request);
  const cost = estimatePaidCostPer1000Entries();
  return {
    ...base,
    paidCallsAllowed: false,
    provider: {
      recommendedModelId: cost.modelId,
      estimatedUsdPer1000: cost.estimatedUsdPer1000,
      paidCallsAllowed: false,
    },
  };
}

export function assertTranslationProviderGated(): typeof TRANSLATION_ADAPTER_POLICY {
  return TRANSLATION_ADAPTER_POLICY;
}
