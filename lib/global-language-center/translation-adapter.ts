/**
 * Translation adapter scaffold — mock only until exact owner YES for paid provider calls.
 * Reuses Core credential/budget architecture later; does not invent a parallel OpenAI client.
 */

import type {
  TranslationJobEstimate,
  TranslationJobResult,
  TranslationUnitRecord,
} from "./types";

export const TRANSLATION_ADAPTER_POLICY = {
  paidCallsAllowed: false as const,
  defaultMode: "mock" as const,
  requiresOwnerYesForProvider: true,
  neverSendCredentialsOrTokens: true,
  neverAutoPublish: true,
  priceVersion: "mock-v0",
} as const;

export type TranslationBatchRequest = {
  targetLocaleId: string;
  units: TranslationUnitRecord[];
  /** When true, only estimate — no mutation semantics. */
  dryRun?: boolean;
  /** Owner YES required before this can be true. */
  allowPaidProvider?: boolean;
};

function estimateTokens(textLength: number): { input: number; output: number } {
  const input = Math.max(1, Math.ceil(textLength / 4));
  return { input, output: Math.ceil(input * 1.1) };
}

export function estimateTranslationBatch(
  request: TranslationBatchRequest,
): TranslationJobEstimate {
  const unlocked = request.units.filter((unit) => !unit.locked && unit.status !== "archived");
  const approxChars = unlocked.length * 240;
  const tokens = estimateTokens(approxChars);
  return {
    mode: "mock",
    unitCount: unlocked.length,
    estimatedInputTokens: tokens.input,
    estimatedOutputTokens: tokens.output,
    estimatedCostMinor: 0,
    currency: "USD",
    priceVersion: TRANSLATION_ADAPTER_POLICY.priceVersion,
    paidCallsAllowed: false,
  };
}

/**
 * Mock translate: returns placeholder status transitions without calling any provider.
 * Paid provider path is hard-blocked until allowPaidProvider + separate owner YES.
 */
export function runTranslationBatch(request: TranslationBatchRequest): TranslationJobResult {
  if (request.allowPaidProvider) {
    return {
      mode: "provider_gated",
      status: "blocked_paid_provider",
      unitsProcessed: 0,
      unitsSkippedLocked: request.units.filter((u) => u.locked).length,
      actualCostMinor: 0,
      currency: "USD",
      outputs: [],
    };
  }

  if (request.dryRun) {
    const estimate = estimateTranslationBatch(request);
    return {
      mode: "mock",
      status: "dry_run",
      unitsProcessed: estimate.unitCount,
      unitsSkippedLocked: request.units.filter((u) => u.locked).length,
      actualCostMinor: 0,
      currency: "USD",
      outputs: [],
    };
  }

  let skipped = 0;
  const outputs: TranslationJobResult["outputs"] = [];
  for (const unit of request.units) {
    if (unit.locked || unit.status === "archived") {
      skipped += 1;
      continue;
    }
    outputs.push({
      objectFamilyId: unit.objectFamilyId,
      localeId: request.targetLocaleId,
      status: "draft",
      text: `[mock:${request.targetLocaleId}] ${unit.source.namespace}.${unit.source.key}`,
    });
  }

  return {
    mode: "mock",
    status: "mock_completed",
    unitsProcessed: outputs.length,
    unitsSkippedLocked: skipped,
    actualCostMinor: 0,
    currency: "USD",
    outputs,
  };
}
