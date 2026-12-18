/**
 * Scoped paid translation unlock — YES_KC_DOC_PAID_TRANSLATION_PROOF_V1.
 * Hard cap $1.00 · estimated ~$0.20 · never auto-publish · no unrestricted bulk.
 */

import { TRANSLATION_PROVIDER_MODEL_CARDS } from "@/lib/global-language-center/translation-provider";

export const KC_DOC_PAID_TRANSLATION_YES = {
  token: "YES_KC_DOC_PAID_TRANSLATION_PROOF_V1",
  estimatedUsd: 0.2,
  hardCapUsd: 1.0,
  neverAutoPublish: true as const,
  maxDocumentTargetLocales: 3,
  maxKnowledgeUnits: 1,
  maxKnowledgeTargetLocales: 2,
  modelProfileId: "aipify-translation-fast",
  providerModelId: "gpt-4o-mini",
  /** Env arm — set on server after YES; compile stays gated until arm is true. */
  envKey: "AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1",
} as const;

const modelCard =
  TRANSLATION_PROVIDER_MODEL_CARDS.find(
    (row) => row.providerModelId === KC_DOC_PAID_TRANSLATION_YES.providerModelId,
  ) ?? TRANSLATION_PROVIDER_MODEL_CARDS[0]!;

export function isKcDocPaidTranslationYesArmed(): boolean {
  return process.env[KC_DOC_PAID_TRANSLATION_YES.envKey] === "true";
}

export function paidTranslationListPriceUsdPer1M(): { input: number; output: number } {
  return { input: modelCard.inputUsdPer1M, output: modelCard.outputUsdPer1M };
}

export function estimateUsdFromTokens(inputTokens: number, outputTokens: number): number {
  const price = paidTranslationListPriceUsdPer1M();
  const usd =
    (Math.max(0, inputTokens) * price.input) / 1_000_000 +
    (Math.max(0, outputTokens) * price.output) / 1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}

/** Rough chars→tokens for estimates (≈4 chars/token). */
export function estimateTokensFromChars(chars: number): { input: number; output: number } {
  const input = Math.max(1, Math.ceil(chars / 4));
  const output = Math.ceil(input * 1.15);
  return { input, output };
}

type UsageBucket = {
  estimatedUsd: number;
  actualUsd: number;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  attributions: Array<{
    at: string;
    kind: "document" | "knowledge";
    unitKey: string;
    targetLocale: string;
    estimatedUsd: number;
    actualUsd: number;
    inputTokens: number;
    outputTokens: number;
  }>;
};

const globalKey = "__aipify_kc_doc_paid_tx_usage_v1__";

function usageState(): UsageBucket {
  const g = globalThis as typeof globalThis & { [globalKey]?: UsageBucket };
  if (!g[globalKey]) {
    g[globalKey] = {
      estimatedUsd: 0,
      actualUsd: 0,
      calls: 0,
      inputTokens: 0,
      outputTokens: 0,
      attributions: [],
    };
  }
  return g[globalKey]!;
}

export function getPaidTranslationUsageSnapshot(): Readonly<UsageBucket> {
  return { ...usageState(), attributions: [...usageState().attributions] };
}

export function remainingPaidBudgetUsd(): number {
  const used = usageState().actualUsd;
  return Math.max(0, KC_DOC_PAID_TRANSLATION_YES.hardCapUsd - used);
}

export function assertWithinHardCap(additionalUsd: number): {
  ok: true;
  remainingUsd: number;
} | { ok: false; code: "hard_cap_exceeded"; remainingUsd: number; requestedUsd: number } {
  const remaining = remainingPaidBudgetUsd();
  if (additionalUsd > remaining + 1e-9) {
    return {
      ok: false,
      code: "hard_cap_exceeded",
      remainingUsd: remaining,
      requestedUsd: additionalUsd,
    };
  }
  return { ok: true, remainingUsd: remaining };
}

export function recordPaidTranslationUsage(input: {
  kind: "document" | "knowledge";
  unitKey: string;
  targetLocale: string;
  estimatedUsd: number;
  actualUsd: number;
  inputTokens: number;
  outputTokens: number;
}): void {
  const bucket = usageState();
  bucket.calls += 1;
  bucket.estimatedUsd += input.estimatedUsd;
  bucket.actualUsd += input.actualUsd;
  bucket.inputTokens += input.inputTokens;
  bucket.outputTokens += input.outputTokens;
  bucket.attributions.push({
    at: new Date().toISOString(),
    kind: input.kind,
    unitKey: input.unitKey,
    targetLocale: input.targetLocale,
    estimatedUsd: input.estimatedUsd,
    actualUsd: input.actualUsd,
    inputTokens: input.inputTokens,
    outputTokens: input.outputTokens,
  });
}
