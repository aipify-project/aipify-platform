import assert from "node:assert/strict";
import {
  PRODUCT_COMMISSION_EXAMPLE_FIXTURE,
  PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED,
  activateProductCommissionDraft,
  deactivateProductCommissionDraft,
  defaultProductCommissionDraft,
  detectDuplicateProductMappings,
  duplicateProductCommissionPresentationDraft,
  previewProductCommission,
  validateProductCommissionDraft,
} from "./product-commission-register";
import { buildSellerSalesProductsModel } from "./seller-sales-products";
import { resolveLineCommissionRule } from "./commission-rule-precedence";
import { evaluateOrderCommissions, exampleVerifiedFixedCreditMinor } from "./commission-engine-v27";
import {
  PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED,
  validateMerchantConversionEventV27,
  listProviderReadinessMatrixV27,
} from "./conversion-contract-v27";
import { defaultMerchantCommissionRuleDraft } from "./commission-rules";

assert.equal(PRODUCT_COMMISSION_REGISTER_WRITES_ACTIVATED, false);
assert.equal(PRODUCTION_LOCAL_FIXTURE_CREDIT_ALLOWED, false);

// unset vs zero
{
  const unset = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    currency: "EUR",
    productName: "Widget",
    fixedAmountMajor: null,
  });
  assert.equal(unset.ok, false);
  if (!unset.ok) assert.ok(unset.issues.includes("fixed_amount_unset"));

  const zero = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    currency: "EUR",
    productName: "Widget",
    fixedAmountMajor: 0,
  });
  assert.equal(zero.ok, true);

  const invalidCurrency = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    currency: "ZZZ",
    productName: "Widget",
    fixedAmountMajor: 10,
  });
  assert.equal(invalidCurrency.ok, false);
  if (!invalidCurrency.ok) assert.ok(invalidCurrency.issues.includes("currency_invalid"));
}

// subscription trigger guard
{
  const bad = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    currency: "EUR",
    productName: "Sub",
    fixedAmountMajor: 10,
    earningTrigger: "second_distinct_paid_period",
    isSubscriptionProduct: false,
  });
  assert.equal(bad.ok, false);
}

// https sales page
{
  const bad = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    currency: "EUR",
    productName: "Widget",
    fixedAmountMajor: 10,
    salesPageUrl: "http://example.com/p",
  });
  assert.equal(bad.ok, false);
}

// example preview 5000 / 2500
{
  const draft = validateProductCommissionDraft({
    ...defaultProductCommissionDraft(),
    productName: PRODUCT_COMMISSION_EXAMPLE_FIXTURE.productName,
    referencePriceMajor: PRODUCT_COMMISSION_EXAMPLE_FIXTURE.referencePriceMajor,
    currency: PRODUCT_COMMISSION_EXAMPLE_FIXTURE.currency,
    mode: "fixed",
    fixedAmountMajor: PRODUCT_COMMISSION_EXAMPLE_FIXTURE.fixedAmountMajor,
  });
  assert.equal(draft.ok, true);
  if (draft.ok) {
    const preview = previewProductCommission(draft.value);
    assert.equal(preview.sellerCommissionMajor, 2500);
    assert.equal(preview.remainingAfterCommissionMajor, 2500);
    assert.equal(preview.usesReferencePriceNotPaidNet, true);
  }
}

// variant precedence over product
{
  const productRules = [
    {
      id: "p1",
      draft: {
        ...defaultProductCommissionDraft(),
        productName: "P",
        publicationStatus: "published" as const,
        providerNamespace: "shopify",
        externalProductId: "prod-1",
        externalVariantId: null,
        fixedAmountMajor: 100,
        mode: "fixed" as const,
        currency: "NOK",
      },
    },
    {
      id: "v1",
      draft: {
        ...defaultProductCommissionDraft(),
        productName: "V",
        publicationStatus: "published" as const,
        providerNamespace: "shopify",
        externalProductId: "prod-1",
        externalVariantId: "var-9",
        fixedAmountMajor: 2500,
        mode: "fixed" as const,
        currency: "NOK",
      },
    },
  ];
  const decision = resolveLineCommissionRule({
    scopeMode: "combined",
    line: {
      providerNamespace: "shopify",
      externalProductId: "prod-1",
      externalVariantId: "var-9",
    },
    productRules,
    generalRule: null,
    generalFallbackEnabled: false,
  });
  assert.equal(decision.source, "variant");
  assert.equal(decision.productRuleId, "v1");
}

// product_only unmapped → no commission
{
  const decision = resolveLineCommissionRule({
    scopeMode: "product_only",
    line: { providerNamespace: "shopify", externalProductId: "x", externalVariantId: null },
    productRules: [],
    generalRule: {
      ...defaultMerchantCommissionRuleDraft(),
      fixedAmountMajor: 50,
      mode: "fixed",
      currency: "NOK",
    },
    generalFallbackEnabled: true,
  });
  assert.equal(decision.source, "unmapped");
}

// duplicate mappings
{
  const conflicts = detectDuplicateProductMappings([
    {
      id: "a",
      providerNamespace: "shopify",
      externalProductId: null,
      externalVariantId: "v1",
      publicationStatus: "published",
    },
    {
      id: "b",
      providerNamespace: "shopify",
      externalProductId: null,
      externalVariantId: "v1",
      publicationStatus: "published",
    },
  ]);
  assert.ok(conflicts.some((c) => c.startsWith("variant_conflict")));
}

// conversion: production fixture forbidden; paid capture required
{
  const prod = validateMerchantConversionEventV27(
    {
      provider: "local_fixture",
      providerStoreId: "s1",
      providerEventId: "e1",
      economicOrderId: "o1",
      eventKind: "order_paid",
      paidCaptured: true,
      currency: "NOK",
      occurredAtIso: new Date().toISOString(),
      lines: [
        {
          providerProductId: "p",
          providerVariantId: null,
          quantity: 1,
          eligibleNetMinor: 500000,
          currency: "NOK",
        },
      ],
    },
    { environment: "production" },
  );
  assert.equal(prod.ok, false);

  const unpaid = validateMerchantConversionEventV27(
    {
      provider: "shopify",
      providerStoreId: "s1",
      providerEventId: "e1",
      economicOrderId: "o1",
      eventKind: "order_paid",
      paidCaptured: false,
      currency: "NOK",
      occurredAtIso: new Date().toISOString(),
      lines: [
        {
          providerProductId: "p",
          providerVariantId: null,
          quantity: 1,
          eligibleNetMinor: 500000,
          currency: "NOK",
        },
      ],
    },
    { environment: "test" },
  );
  assert.equal(unpaid.ok, false);
}

// engine 5000/2500
{
  const ex = exampleVerifiedFixedCreditMinor();
  assert.equal(ex.eligibleNetMinor, 500000);
  assert.equal(ex.commissionMinor, 250000);

  const evaluated = evaluateOrderCommissions({
    scopeMode: "product_only",
    generalFallbackEnabled: false,
    providerNamespace: "shopify",
    lines: [
      {
        providerProductId: "prod-1",
        providerVariantId: "var-9",
        quantity: 1,
        eligibleNetMinor: 500000,
        currency: "NOK",
      },
    ],
    productRules: [
      {
        id: "v1",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Generic product",
          publicationStatus: "published",
          providerNamespace: "shopify",
          externalProductId: "prod-1",
          externalVariantId: "var-9",
          mode: "fixed",
          fixedAmountMajor: 2500,
          currency: "NOK",
        },
      },
    ],
    generalRule: null,
  });
  assert.equal(evaluated.lines[0]?.commissionMinor, 250000);
  assert.equal(evaluated.lines[0]?.blockedReason, null);
}

// clicked A bought B → B mapping
{
  const evaluated = evaluateOrderCommissions({
    scopeMode: "product_only",
    generalFallbackEnabled: false,
    providerNamespace: "shopify",
    lines: [
      {
        providerProductId: "B",
        providerVariantId: null,
        quantity: 1,
        eligibleNetMinor: 10000,
        currency: "NOK",
      },
    ],
    productRules: [
      {
        id: "a",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "A",
          publicationStatus: "published",
          providerNamespace: "shopify",
          externalProductId: "A",
          fixedAmountMajor: 1,
          currency: "NOK",
          mode: "fixed",
        },
      },
      {
        id: "b",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "B",
          publicationStatus: "published",
          providerNamespace: "shopify",
          externalProductId: "B",
          fixedAmountMajor: 50,
          currency: "NOK",
          mode: "fixed",
        },
      },
    ],
    generalRule: null,
  });
  assert.equal(evaluated.lines[0]?.decision.productRuleId, "b");
  assert.equal(evaluated.lines[0]?.commissionMinor, 5000);
}

assert.ok(listProviderReadinessMatrixV27().every((p) => p.operational === false || p.provider === "local_fixture"));
assert.ok(
  listProviderReadinessMatrixV27().find((p) => p.provider === "local_fixture")?.operational === false,
);

// presentation duplicate strips Stripe/commission ledger
{
  const source = {
    ...defaultProductCommissionDraft(),
    productName: "Kompis Web Standard",
    shortDescription: "Reference",
    imageUrl: "https://cdn.example/img.png",
    currency: "nok",
    mode: "fixed" as const,
    fixedAmountMajor: 199,
    referencePriceMajor: 599,
    providerNamespace: "stripe",
    externalProductId: "prod_x",
    externalVariantId: "price_y",
    salesPageUrl: "https://example.com/buy",
    publicationStatus: "published" as const,
    isSubscriptionProduct: true,
  };
  const copy = duplicateProductCommissionPresentationDraft(source);
  assert.equal(copy.publicationStatus, "draft");
  assert.match(copy.productName, /copy/i);
  assert.equal(copy.shortDescription, "Reference");
  assert.equal(copy.imageUrl, source.imageUrl);
  assert.equal(copy.currency, "NOK");
  assert.equal(copy.providerNamespace, null);
  assert.equal(copy.externalProductId, null);
  assert.equal(copy.externalVariantId, null);
  assert.equal(copy.salesPageUrl, null);
  assert.equal(copy.fixedAmountMajor, null);
  assert.equal(copy.referencePriceMajor, null);
  assert.equal(copy.isSubscriptionProduct, true);
  assert.equal(activateProductCommissionDraft(copy).publicationStatus, "published");
  assert.equal(deactivateProductCommissionDraft(copy).publicationStatus, "archived");
}

// seller four-column compact list contract
{
  const model = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "tok_abc",
    products: [
      {
        id: "p1",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Widget",
          publicationStatus: "published",
          referencePriceMajor: 100,
          fixedAmountMajor: 20,
          mode: "fixed",
          currency: "NOK",
          salesPageUrl: "https://example.com/w",
        },
      },
    ],
  });
  assert.deepEqual([...model.columns], ["name", "price", "commission", "link", "actions"]);
  assert.equal(model.rows.length, 1);
  assert.equal(model.rows[0]?.name, "Widget");
  assert.ok(model.rows[0]?.referencePriceLabel?.includes("100") ?? false);
  assert.ok(model.rows[0]?.commissionLabel.includes("20"));
  assert.equal(model.rows[0]?.commissionConfigured, true);
  assert.equal(model.rows[0]?.commissionStatus, "configured");
  assert.equal(model.rows[0]?.canPromote, true);
  assert.equal(model.rows[0]?.productKey, "p1");
  assert.equal(model.rows[0]?.productLinkPath, "/r/tok_abc/p/p1");
}

{
  const csp = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "csp-abcdef012345",
    referralChannel: "referral_link",
    promoteAllowedByProductKey: { kompis_web: true },
    products: [
      {
        id: "kompis_web::standard::month",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Buddy Web",
          publicationStatus: "published",
          referencePriceMajor: 0,
          fixedAmountMajor: 0,
          mode: "fixed",
          currency: "NOK",
        },
      },
    ],
  });
  assert.equal(
    csp.rows[0]?.productLinkPath,
    "/p/csp-abcdef012345/kompis_web?channel=referral_link&variant=standard&interval=month",
  );
  assert.equal(csp.rows[0]?.canPromote, true);
}

{
  const growth = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "north-studio",
    referralChannel: "referral_link",
    referralPathStyle: "growth",
    promoteAllowedByProductKey: { kompis_web: true },
    products: [
      {
        id: "kompis_web::standard::month",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Buddy Web",
          publicationStatus: "published",
          referencePriceMajor: 0,
          fixedAmountMajor: 0,
          mode: "fixed",
          currency: "NOK",
        },
      },
    ],
  });
  assert.equal(
    growth.rows[0]?.productLinkPath,
    "/p/north-studio/kompis_web?channel=referral_link&variant=standard&interval=month",
  );
  assert.equal(growth.rows[0]?.canPromote, true);
}

{
  const blocked = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "csp-abcdef012345",
    promoteAllowedByProductKey: { aipify_booking: false },
    products: [
      {
        id: "aipify_booking::solo::month",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Booking",
          publicationStatus: "published",
          referencePriceMajor: 799,
          mode: "fixed",
          fixedAmountMajor: 50,
          currency: "NOK",
        },
      },
    ],
  });
  assert.equal(blocked.rows[0]?.canPromote, false);
  assert.equal(blocked.rows[0]?.productLinkPath, "");
  assert.equal(blocked.rows[0]?.promoteBlockReason, "not_certified");
}

{
  const zero = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "tok",
    products: [
      {
        id: "aipify_booking::solo::month",
        draft: {
          ...defaultProductCommissionDraft(),
          productName: "Booking Solo",
          publicationStatus: "published",
          referencePriceMajor: 799,
          fixedAmountMajor: 0,
          mode: "fixed",
          currency: "NOK",
        },
      },
    ],
  });
  assert.equal(zero.rows[0]?.commissionStatus, "zero");
  assert.equal(zero.rows[0]?.commissionConfigured, true);
  assert.equal(zero.rows[0]?.billingInterval, "month");
  assert.equal(zero.rows[0]?.canPromote, true);
  assert.match(zero.rows[0]?.commissionZeroLabel ?? "", /0/);
  assert.equal(zero.rows[0]?.commissionLabel, "");
}

{
  const missing = buildSellerSalesProductsModel({
    sellerActive: true,
    trackingReady: true,
    generalReferralToken: "tok",
    products: [
      {
        id: "p_missing::v::year",
        draft: {
          ...defaultProductCommissionDraft(),
    currency: "EUR",
          productName: "Unset",
          publicationStatus: "published",
          referencePriceMajor: 100,
        },
      },
    ],
  });
  assert.equal(missing.rows[0]?.commissionStatus, "missing");
  assert.equal(missing.rows[0]?.commissionConfigured, false);
  assert.equal(missing.rows[0]?.billingInterval, "year");
  assert.equal(missing.rows[0]?.canPromote, false);
  assert.equal(missing.rows[0]?.promoteBlockReason, "commission_missing");
  assert.equal(missing.rows[0]?.productLinkPath, "");
}

console.log("product-commission-register.test.ts: ok");
