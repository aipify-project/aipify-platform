/**
 * Document translation plan — reuses KC paid-start gates and tariff honesty.
 * Mock drafts are never accepted as provider proof. Paid starts stay blocked
 * until TRANSLATION_ADAPTER_POLICY + pricingAvailable unlock.
 */

import { TRANSLATION_ADAPTER_POLICY } from "@/lib/global-language-center/translation-adapter";
import { assertPaidTranslationStartAllowed } from "@/lib/platform-knowledge-translation/cost";
import type { KnowledgeTranslationCostEstimate } from "@/lib/platform-knowledge-translation/types";
import { isValidBusinessLanguageTag } from "./business-languages";

export type DocumentTranslationUnitPlan = {
  unitKey: string;
  sourceLocale: string;
  targetLocale: string;
  estimatedInputChars: number;
};

export type DocumentTranslationPrepareInput = {
  documentId: string;
  sourceLocale: string;
  title: string;
  bodyHtml: string;
  targetLocales: readonly string[];
};

export type DocumentTranslationPrepareResult = {
  ok: true;
  paidCallsAllowed: boolean;
  requiresOwnerYes: boolean;
  neverAutoPublish: true;
  units: DocumentTranslationUnitPlan[];
  cost: KnowledgeTranslationCostEstimate;
  paidStartAllowed: boolean;
  paidStartBlockCode: "pricing_unavailable" | "empty_plan" | "policy_gated" | null;
  mockNotAcceptedAsProof: true;
};

function stripHtmlApprox(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function estimateDocumentTranslationCost(
  units: readonly DocumentTranslationUnitPlan[],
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
    basis:
      "Character count of document title+body text only. No authoritative document_translation tariff is registered yet.",
    uncertaintyNote:
      "Estimated total is unavailable until Platform registers a document_translation usage tariff. Paid mass runs stay blocked. See AIPIFY_AGENT_2_KC_V2_PAID_TRANSLATION_USAGE_APPROVAL_SCOPE.text.",
    pricingAvailable: false,
  };
}

export function prepareDocumentTranslationPlan(
  input: DocumentTranslationPrepareInput,
): DocumentTranslationPrepareResult | { ok: false; error: string } {
  const source = input.sourceLocale.trim();
  if (!isValidBusinessLanguageTag(source)) {
    return { ok: false, error: "invalid_source_locale" };
  }
  const title = input.title.trim();
  const bodyText = stripHtmlApprox(input.bodyHtml);
  if (!title || !bodyText) {
    return { ok: false, error: "empty_document" };
  }

  const targets = [
    ...new Set(
      input.targetLocales
        .map((row) => row.trim())
        .filter((row) => row && row !== source && isValidBusinessLanguageTag(row)),
    ),
  ];
  if (targets.length === 0) {
    return { ok: false, error: "no_valid_targets" };
  }

  const chars = title.length + bodyText.length;
  const units: DocumentTranslationUnitPlan[] = targets.map((locale) => ({
    unitKey: `${input.documentId}:${source}:${locale}`,
    sourceLocale: source,
    targetLocale: locale,
    estimatedInputChars: chars,
  }));

  const cost = estimateDocumentTranslationCost(units);
  const paidAssert = assertPaidTranslationStartAllowed(cost);
  // Policy is currently compile-time false; keep boolean so YES unlocks without type fight.
  const policyAllows = Boolean(TRANSLATION_ADAPTER_POLICY.paidCallsAllowed);
  let paidStartBlockCode: DocumentTranslationPrepareResult["paidStartBlockCode"] = null;
  let paidStartAllowed = false;
  if (!policyAllows) {
    paidStartBlockCode = "policy_gated";
  } else if (!paidAssert.ok) {
    paidStartBlockCode = paidAssert.code;
  } else {
    paidStartAllowed = true;
  }

  return {
    ok: true,
    paidCallsAllowed: policyAllows,
    requiresOwnerYes: TRANSLATION_ADAPTER_POLICY.requiresOwnerYesForProvider,
    neverAutoPublish: true,
    units,
    cost,
    paidStartAllowed,
    paidStartBlockCode,
    mockNotAcceptedAsProof: true,
  };
}

/**
 * Preserve financial tokens across translation review.
 * Used as a post-check — never invents values; only verifies presence.
 */
export function extractFinancialTokens(text: string): string[] {
  const matches = text.match(
    /\b\d{1,3}(?:[ \u00a0.,]\d{3})*(?:[.,]\d{2})?\b|\b\d+(?:[.,]\d+)?\s?%|\b(?:NOK|USD|EUR|SEK|DKK|GBP)\b/gi,
  );
  return matches ? [...new Set(matches.map((m) => m.trim()))] : [];
}

export function financialTokensPreserved(source: string, translated: string): boolean {
  const required = extractFinancialTokens(source);
  if (required.length === 0) return true;
  return required.every((token) => translated.includes(token));
}
