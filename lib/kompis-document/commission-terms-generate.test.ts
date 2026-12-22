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
import {
  searchBusinessLanguageOptions,
  normalizeTenantBusinessLanguageSelection,
} from "./business-language-search";
import {
  coreAnnualQualificationRuleText,
  coreMonthlyQualificationRuleText,
  formatFuturePurchaseTermsSummary,
  projectCommissionTermsFactsFromCore,
} from "./core-commission-facts";
import { parseMerchantProductVariants } from "@/lib/sales-partner-commercial-product/merchant-product-variants";
import {
  financialTokensPreserved,
  prepareDocumentTranslationPlan,
} from "./document-translation";
import { qualifyFixedCommission } from "@/lib/product-catalog/commission-rules";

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
  const result = generateCommissionTermsDocument({
    ...baseFacts(),
    sourceLocale: "en",
  });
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
  assert.match(result.bodyHtml, /future-purchase commission model is not published/);
  assert.doesNotMatch(result.bodyHtml, /every later purchase earns/i);
  assert.match(result.bodyHtml, /Aipify Group AS/);
  assert.equal(result.legalReviewRecommended, true);
  assert.equal(result.financialSeparation.termsDocumentIsCalculationEngine, false);
  assert.match(result.bodyHtml, /product commission settings/);
  assert.doesNotMatch(result.bodyHtml, /\b99[,.]?00\b/);
});

test("Norwegian generation uses localized headings and never invents rates", () => {
  const result = generateCommissionTermsDocument(baseFacts());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.title, /selger- og provisjonsvilkår/);
  assert.match(result.bodyHtml, /Selgerforhold/);
  assert.match(result.bodyHtml, /Provisjon og kvalifisering/);
  assert.doesNotMatch(result.bodyHtml, /Seller relationship/);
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

test("Core qualification: monthly after second payment, annual after first — not tenant hardcodes", () => {
  const monthly = qualifyFixedCommission({
    interval: "month",
    event: "second_confirmed_paid_period",
    paymentCaptured: true,
  });
  const annual = qualifyFixedCommission({
    interval: "year",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  });
  assert.equal(monthly.action, "accrue");
  assert.equal(monthly.reason, "monthly_after_second_paid_period");
  assert.equal(annual.action, "accrue");
  assert.equal(annual.reason, "annual_on_first_paid_year");
  assert.match(coreMonthlyQualificationRuleText(), /second successful ordinary monthly/);
  assert.match(coreAnnualQualificationRuleText(), /first successful annual/);
  assert.doesNotMatch(coreMonthlyQualificationRuleText(), /UnoNight|Unonight|unonight/i);
});

test("projectCommissionTermsFactsFromCore uses configured rates only (placeholder tenant)", () => {
  const facts = projectCommissionTermsFactsFromCore({
    sourceLocale: "no",
    companyDisplayName: "NETTSTED_NAVN",
    merchantRows: [
      {
        productName: "Membership Growth",
        currency: "NOK",
        mode: "fixed",
        fixedAmountMajor: 250,
        percentRate: null,
        earningTrigger: "second_distinct_paid_period",
        publicationStatus: "published",
        isSubscriptionProduct: true,
      },
    ],
  });
  const doc = generateCommissionTermsDocument(facts);
  assert.equal(doc.ok, true);
  if (!doc.ok) return;
  assert.match(doc.bodyHtml, /andre vellykkede ordinære månedlige/);
  assert.match(doc.bodyHtml, /første vellykkede årlige/);
  assert.match(doc.bodyHtml, /250\.00 NOK/);
  assert.match(doc.bodyHtml, /NETTSTED_NAVN/);
  assert.doesNotMatch(doc.bodyHtml, /UnoNight|Unonight/i);
});

test("missing published product rates fail closed with a specific rate-gap key", () => {
  const facts = projectCommissionTermsFactsFromCore({
    sourceLocale: "no",
    companyDisplayName: "NETTSTED_NAVN",
    merchantRows: [],
  });
  const doc = generateCommissionTermsDocument(facts);
  assert.equal(doc.ok, false);
  if (doc.ok) return;
  assert.ok(doc.clarifications.some((c) => c.key === "variant_rates"));
  assert.equal(facts.variantRateSummaries.length, 0);
});

test("unpublished configured rates are not used for generation", () => {
  const facts = projectCommissionTermsFactsFromCore({
    sourceLocale: "en",
    companyDisplayName: "NETTSTED_NAVN",
    merchantRows: [
      {
        productName: "Membership Growth",
        currency: "NOK",
        mode: "fixed",
        fixedAmountMajor: 250,
        percentRate: null,
        earningTrigger: "second_distinct_paid_period",
        publicationStatus: "draft",
        isSubscriptionProduct: true,
      },
    ],
  });
  const doc = generateCommissionTermsDocument(facts);
  assert.equal(doc.ok, false);
  if (doc.ok) return;
  assert.ok(doc.clarifications.some((c) => c.key === "variant_rates_unpublished"));
  assert.equal(facts.variantRateSummaries.length, 0);
});

test("published variant rates are projected without inventing amounts", () => {
  const facts = projectCommissionTermsFactsFromCore({
    sourceLocale: "en",
    companyDisplayName: "NETTSTED_NAVN",
    merchantRows: [
      {
        productName: "Membership Growth",
        currency: "NOK",
        mode: "percent",
        fixedAmountMajor: null,
        percentRate: 10,
        earningTrigger: "first_confirmed_payment",
        publicationStatus: "published",
        isSubscriptionProduct: true,
        variants: {
          options: [],
          variants: [
            {
              variantKey: "monthly",
              selection: {},
              label: "Monthly",
              sku: null,
              referencePriceMajor: null,
              currency: "NOK",
              commissionMode: "fixed",
              fixedAmountMajor: 80,
              percentRate: null,
              available: true,
              salesPageUrl: null,
              externalVariantId: null,
            },
          ],
        },
      },
    ],
  });
  assert.equal(facts.variantRateSummaries.length, 1);
  assert.match(facts.variantRateSummaries[0] ?? "", /Membership Growth \/ Monthly/);
  assert.match(facts.variantRateSummaries[0] ?? "", /80\.00 NOK/);
  assert.doesNotMatch(facts.variantRateSummaries.join(" "), /10%/);
});

test("Core optionValues variants keep configured rates and distinct labels", () => {
  const parsed = parseMerchantProductVariants({
    options: [
      {
        label: "Billing",
        optionKey: "billing",
        values: [
          { label: "Monthly", valueKey: "monthly" },
          { label: "Annual", valueKey: "annual" },
        ],
      },
    ],
    variants: [
      {
        variantKey: "monthly",
        optionValues: { billing: "monthly" },
        commissionMode: "fixed",
        fixedAmountMajor: 100,
        currency: "NOK",
      },
      {
        variantKey: "annual",
        optionValues: { billing: "annual" },
        commissionMode: "percent",
        percentRate: 10,
        currency: "NOK",
      },
    ],
  });
  const facts = projectCommissionTermsFactsFromCore({
    sourceLocale: "en",
    companyDisplayName: "NETTSTED_NAVN",
    merchantRows: [
      {
        productName: "E2E Product Two",
        currency: "NOK",
        mode: "fixed",
        fixedAmountMajor: 1000,
        percentRate: null,
        earningTrigger: "first_confirmed_payment",
        publicationStatus: "published",
        isSubscriptionProduct: true,
        variants: parsed,
      },
    ],
  });
  assert.equal(facts.variantRateSummaries.length, 2);
  assert.match(facts.variantRateSummaries[0] ?? "", /E2E Product Two \/ Monthly/);
  assert.match(facts.variantRateSummaries[0] ?? "", /100\.00 NOK/);
  assert.match(facts.variantRateSummaries[1] ?? "", /E2E Product Two \/ Annual/);
  assert.match(facts.variantRateSummaries[1] ?? "", /10%/);
  assert.doesNotMatch(facts.variantRateSummaries.join(" "), /Default/);
});

test("searchable business languages and selection normalization include non-GLC tags", () => {
  const catalog = mergeBusinessLanguageOptions({
    glcSuggested: [{ id: "en", displayName: "English", nativeName: "English" }],
    includeExtendedCatalog: true,
  });
  const hits = searchBusinessLanguageOptions(catalog, "arab");
  assert.ok(hits.some((r) => r.id === "ar" && r.direction === "rtl"));
  const selection = normalizeTenantBusinessLanguageSelection({
    sourceLocale: "no",
    selectedLocales: ["no", "ja", "ar", "!!!"],
    glcActiveIds: ["en", "no"],
  });
  assert.equal(selection.ok, true);
  if (!selection.ok) return;
  assert.deepEqual(selection.selectedLocales, ["no", "ja", "ar"]);
  assert.ok(selection.extendedLocales.includes("ja"));
  assert.ok(selection.extendedLocales.includes("ar"));
});

test("document translation prepare stays gated; financial tokens must survive translation", () => {
  const prepared = prepareDocumentTranslationPlan({
    documentId: "doc_fixture_1",
    sourceLocale: "no",
    title: "NETTSTED_NAVN — seller terms",
    bodyHtml: "<h2>Rates</h2><p>Fixed 250.00 NOK after qualification. 12% not invented.</p>",
    targetLocales: ["sv", "ja", "ar"],
  });
  assert.equal(prepared.ok, true);
  if (!prepared.ok) return;
  assert.equal(prepared.yesToken, "YES_KC_DOC_PAID_TRANSLATION_PROOF_V1");
  assert.equal(prepared.mockNotAcceptedAsProof, true);
  assert.equal(prepared.neverAutoPublish, true);
  // Without server env arm, paid start stays blocked (honest).
  if (!process.env.AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1) {
    assert.equal(prepared.paidStartAllowed, false);
    assert.ok(
      ["policy_gated", "pricing_unavailable"].includes(prepared.paidStartBlockCode ?? ""),
    );
  }
  assert.equal(prepared.units.length, 3);
  assert.ok(prepared.units.some((u) => u.targetLocale === "ja"));
  assert.equal(
    financialTokensPreserved("250.00 NOK and 12%", "資格後に 250.00 NOK と 12% を維持"),
    true,
  );
  assert.equal(financialTokensPreserved("250.00 NOK", "資格後に支払います"), false);
});

test("future-purchase terms follow the stored published model and never invent a duration", () => {
  const unpublished = formatFuturePurchaseTermsSummary(null, "en");
  assert.match(unpublished, /not published/);
  assert.doesNotMatch(unpublished, /every later purchase earns/i);

  const published = formatFuturePurchaseTermsSummary(
    {
      model: "new_products_and_subscriptions",
      durationValue: null,
      durationUnit: null,
      durationStart: null,
      durationOpenEnded: false,
      renewalChoice: "no_renewal_commission",
      status: "published",
      policyVersion: "terms_v3",
      economicActivation: "not_activated",
      persisted: true,
    },
    "en",
  );
  assert.match(published, /new products and subscriptions/i);
  assert.match(published, /duration for later purchases is not published/);
  assert.doesNotMatch(published, /\b90 days\b|\b365 days\b/i);

  const generated = generateCommissionTermsDocument({
    ...baseFacts(),
    sourceLocale: "en",
    futurePurchaseSummary: published,
  });
  assert.equal(generated.ok, true);
  if (!generated.ok) return;
  assert.match(generated.bodyHtml, /new products and subscriptions/i);
  assert.match(generated.bodyHtml, /Ordinary renewal/);
});

test("Spanish generated terms keep future-purchase meaning and do not fall back to English", () => {
  const unpublished = formatFuturePurchaseTermsSummary(null, "es-ES");
  assert.match(unpublished, /no hay un modelo publicado/i);
  assert.doesNotMatch(unpublished, /not published/);
  assert.doesNotMatch(unpublished, /every later purchase earns/i);

  const published = formatFuturePurchaseTermsSummary(
    {
      model: "new_products_and_subscriptions",
      durationValue: 12,
      durationUnit: "month",
      durationStart: "established_relation",
      durationOpenEnded: false,
      renewalChoice: "no_renewal_commission",
      status: "published",
      policyVersion: "terms_v3",
      economicActivation: "not_activated",
      persisted: true,
    },
    "es",
  );
  assert.match(published, /productos y suscripciones nuevos/i);
  assert.match(published, /12 meses/);
  assert.match(published, /relación establecida con el cliente/);
  assert.doesNotMatch(published, /new products and subscriptions/i);
  assert.doesNotMatch(published, /\b90 days\b|\b365 days\b/i);

  const generated = generateCommissionTermsDocument({
    ...baseFacts(),
    sourceLocale: "es",
    futurePurchaseSummary: published,
  });
  assert.equal(generated.ok, true);
  if (!generated.ok) return;
  assert.match(generated.title, /condiciones de vendedor y comisión/i);
  assert.match(generated.bodyHtml, /productos y suscripciones nuevos/i);
  assert.match(generated.bodyHtml, /renovación ordinaria/i);
  assert.doesNotMatch(generated.bodyHtml, /Seller relationship/);
});

test("paid YES hard-cap accounting rejects overspend", async () => {
  const { assertWithinHardCap, KC_DOC_PAID_TRANSLATION_YES } = await import(
    "./paid-translation-yes"
  );
  assert.equal(KC_DOC_PAID_TRANSLATION_YES.hardCapUsd, 1);
  assert.equal(KC_DOC_PAID_TRANSLATION_YES.token, "YES_KC_DOC_PAID_TRANSLATION_PROOF_V1");
  const ok = assertWithinHardCap(0.2);
  assert.equal(ok.ok, true);
  const blocked = assertWithinHardCap(2);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.code, "hard_cap_exceeded");
});
