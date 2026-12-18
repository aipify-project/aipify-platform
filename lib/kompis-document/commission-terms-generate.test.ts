import assert from "node:assert/strict";
import test from "node:test";
import {
  generateCommissionTermsDocument,
  type CommissionTermsGenerationFacts,
} from "./commission-terms-generate";
import {
  isValidBusinessLanguageTag,
  mergeBusinessLanguageOptions,
} from "./business-languages";

const baseFacts = (): CommissionTermsGenerationFacts => ({
  sourceLocale: "no",
  companyDisplayName: "NETTSTED_NAVN",
  payingEntityName: "Aipify Group AS",
  monthlyQualificationRule:
    "Commission after the second successful ordinary subscription payment.",
  annualQualificationRule:
    "Commission after the first successful annual subscription payment.",
  variantRateSummaries: ["Growth monthly: configured Core rate", "Annual: configured Core rate"],
  payoutPolicySummary: "Manual monthly payout after qualification.",
  refundPolicySummary: "Refunds adjust unsettled commission per settlement rules.",
  freeTrialQualifies: false,
  oneTimeCommissionOnly: true,
});

test("generation fails closed when required commercial facts are missing", () => {
  const result = generateCommissionTermsDocument({
    ...baseFacts(),
    companyDisplayName: null,
    variantRateSummaries: [],
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, "missing_required_facts");
    assert.ok(result.clarifications.some((c) => c.key === "company_display_name"));
    assert.ok(result.clarifications.some((c) => c.key === "variant_rates"));
  }
});

test("generation produces seven professional sections from configured facts only", () => {
  const result = generateCommissionTermsDocument(baseFacts());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.title, /NETTSTED_NAVN/);
  assert.match(result.bodyHtml, /Seller relationship/);
  assert.match(result.bodyHtml, /Commission and qualification/);
  assert.match(result.bodyHtml, /second successful ordinary subscription payment/);
  assert.match(result.bodyHtml, /first successful annual subscription payment/);
  assert.match(result.bodyHtml, /configured Core rate/);
  assert.match(result.bodyHtml, /do not qualify for commission/);
  assert.match(result.bodyHtml, /one-time commission only/);
  assert.match(result.bodyHtml, /Aipify Group AS/);
  assert.equal(result.legalReviewRecommended, true);
  assert.equal(result.financialSeparation.termsDocumentIsCalculationEngine, false);
  assert.match(result.bodyHtml, /product commission settings/);
  assert.doesNotMatch(result.bodyHtml, /\b99[,.]?00\b/);
});

test("business languages merge GLC suggestions with extended catalog without UI whitelist lock", () => {
  const rows = mergeBusinessLanguageOptions({
    glcSuggested: [
      { id: "no", bcp47: "nb-NO", displayName: "Norwegian", nativeName: "Norsk" },
      { id: "en", bcp47: "en", displayName: "English", nativeName: "English" },
    ],
    includeExtendedCatalog: true,
  });
  assert.ok(rows.some((r) => r.id === "no" && r.source === "suggested_from_glc"));
  assert.ok(rows.some((r) => r.id === "ja"));
  assert.ok(rows.some((r) => r.id === "pt-BR"));
  assert.ok(rows.some((r) => r.id === "ar" && r.direction === "rtl"));
  assert.equal(isValidBusinessLanguageTag("zh-Hans"), true);
  assert.equal(isValidBusinessLanguageTag("!!!"), false);
});
