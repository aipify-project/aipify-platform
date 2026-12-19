/**
 * Document translation plan — reuses KC paid-start gates and tariff honesty.
 * Mock drafts are never accepted as provider proof.
 * Paid starts unlock only under YES_KC_DOC_PAID_TRANSLATION_PROOF_V1 + env arm.
 */

import type { KnowledgeTranslationCostEstimate } from "@/lib/platform-knowledge-translation/types";
import { assertPaidTranslationStartAllowed } from "@/lib/platform-knowledge-translation/cost";
import { isValidBusinessLanguageTag } from "./business-languages";
import {
  estimateTokensFromChars,
  estimateUsdFromTokens,
  isKcDocPaidTranslationYesArmed,
  KC_DOC_PAID_TRANSLATION_YES,
} from "./paid-translation-yes";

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
  yesToken: typeof KC_DOC_PAID_TRANSLATION_YES.token;
  units: DocumentTranslationUnitPlan[];
  cost: KnowledgeTranslationCostEstimate;
  paidStartAllowed: boolean;
  paidStartBlockCode:
    | "pricing_unavailable"
    | "empty_plan"
    | "policy_gated"
    | "too_many_targets"
    | null;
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
  const armed = isKcDocPaidTranslationYesArmed();
  if (!armed) {
    return {
      currency: "USD",
      estimatedTotal: null,
      estimatedUnits: units.length,
      estimatedInputChars,
      basis:
        "Character count of document title+body text only. Paid tariff unlocks only under YES_KC_DOC_PAID_TRANSLATION_PROOF_V1.",
      uncertaintyNote:
        "Estimated total unavailable until AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1=true is armed on the server.",
      pricingAvailable: false,
    };
  }

  let estimatedTotal = 0;
  for (const unit of units) {
    const tokens = estimateTokensFromChars(unit.estimatedInputChars);
    estimatedTotal += estimateUsdFromTokens(tokens.input, tokens.output);
  }
  estimatedTotal = Math.round(estimatedTotal * 1_000_000) / 1_000_000;

  return {
    currency: "USD",
    estimatedTotal,
    estimatedUnits: units.length,
    estimatedInputChars,
    basis: `gpt-4o-mini list price under ${KC_DOC_PAID_TRANSLATION_YES.token}; hard cap $${KC_DOC_PAID_TRANSLATION_YES.hardCapUsd}.`,
    uncertaintyNote:
      "Actual billed tokens may differ slightly; hard cap stops further paid calls.",
    pricingAvailable: true,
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
  const policyAllows = isKcDocPaidTranslationYesArmed();
  let paidStartBlockCode: DocumentTranslationPrepareResult["paidStartBlockCode"] = null;
  let paidStartAllowed = false;
  if (targets.length > KC_DOC_PAID_TRANSLATION_YES.maxDocumentTargetLocales) {
    paidStartBlockCode = "too_many_targets";
  } else if (!policyAllows) {
    paidStartBlockCode = "policy_gated";
  } else if (!paidAssert.ok) {
    paidStartBlockCode = paidAssert.code;
  } else {
    paidStartAllowed = true;
  }

  return {
    ok: true,
    paidCallsAllowed: policyAllows,
    requiresOwnerYes: true,
    neverAutoPublish: true,
    yesToken: KC_DOC_PAID_TRANSLATION_YES.token,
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
