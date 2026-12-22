import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  emptyFuturePurchasePolicySnapshot,
  evaluateFuturePurchaseCommissionRight,
  parseFuturePurchasePolicySnapshot,
} from "./future-purchase-commission-policy";

const root = process.cwd();

assert.equal(parseFuturePurchasePolicySnapshot(null).status, "not_configured");
assert.equal(parseFuturePurchasePolicySnapshot({ model: "invented" }).status, "invalid");

const publishedNewProducts = parseFuturePurchasePolicySnapshot({
  futurePurchase: {
    model: "new_products_and_subscriptions",
    status: "published",
    durationValue: 12,
    durationUnit: "month",
    durationStart: "established_relation",
    economicActivation: "activated",
    persisted: true,
    policyVersion: "terms_v3",
  },
});
assert.equal(publishedNewProducts.model, "new_products_and_subscriptions");
assert.equal(publishedNewProducts.status, "published");

const first = evaluateFuturePurchaseCommissionRight({
  policy: publishedNewProducts,
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: true,
  isNewCanonicalProductOrSubscription: true,
  isRenewalOfSameSubscription: false,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: true,
});
assert.deepEqual(first, { allowed: true, reason: "first_qualifying_purchase" });

const laterNewProduct = evaluateFuturePurchaseCommissionRight({
  policy: publishedNewProducts,
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: false,
  isNewCanonicalProductOrSubscription: true,
  isRenewalOfSameSubscription: false,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: true,
});
assert.deepEqual(laterNewProduct, { allowed: true, reason: "new_canonical_product" });

const renewal = evaluateFuturePurchaseCommissionRight({
  policy: publishedNewProducts,
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: false,
  isNewCanonicalProductOrSubscription: false,
  isRenewalOfSameSubscription: true,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: true,
});
assert.equal(renewal.allowed, false);

const unconfiguredLater = evaluateFuturePurchaseCommissionRight({
  policy: emptyFuturePurchasePolicySnapshot(),
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: false,
  isNewCanonicalProductOrSubscription: true,
  isRenewalOfSameSubscription: false,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: true,
});
assert.deepEqual(unconfiguredLater, {
  allowed: true,
  reason: "legacy_approved_policy",
});

const draftLater = evaluateFuturePurchaseCommissionRight({
  policy: parseFuturePurchasePolicySnapshot({
    model: "new_products_and_subscriptions",
    status: "draft",
    durationOpenEnded: true,
    persisted: true,
  }),
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: false,
  isNewCanonicalProductOrSubscription: true,
  isRenewalOfSameSubscription: false,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: true,
});
assert.deepEqual(draftLater, {
  allowed: false,
  reason: "not_configured_future_rights",
});

const unconfiguredFirst = evaluateFuturePurchaseCommissionRight({
  policy: emptyFuturePurchasePolicySnapshot(),
  hasEstablishedAttribution: true,
  isFirstQualifyingPurchaseForProgram: true,
  isNewCanonicalProductOrSubscription: true,
  isRenewalOfSameSubscription: false,
  hasValidSellerLinkOnThisPurchase: false,
  customerAttributionStillValid: null,
});
assert.deepEqual(unconfiguredFirst, {
  allowed: true,
  reason: "legacy_approved_policy",
});

const referralOnly = parseFuturePurchasePolicySnapshot({
  model: "valid_seller_link_only",
  status: "published",
  durationOpenEnded: true,
  economicActivation: "activated",
  persisted: true,
});
assert.equal(
  evaluateFuturePurchaseCommissionRight({
    policy: referralOnly,
    hasEstablishedAttribution: true,
    isFirstQualifyingPurchaseForProgram: false,
    isNewCanonicalProductOrSubscription: true,
    isRenewalOfSameSubscription: false,
    hasValidSellerLinkOnThisPurchase: false,
    customerAttributionStillValid: true,
  }).allowed,
  false,
);

const sql = readFileSync(
  join(root, "docs/platform/sql-candidates/sales_partner_future_purchase_commission_v1.sql"),
  "utf8",
);
assert.match(sql, /APPLY_BLOCKED sales_partner_future_purchase_commission_v1/);
assert.match(sql, /first_qualifying_purchase_only/);
assert.match(sql, /new_products_and_subscriptions/);
assert.match(sql, /all_qualifying_purchases/);
assert.match(sql, /valid_seller_link_only/);
assert.doesNotMatch(sql, /365 days/);
assert.doesNotMatch(sql, /lifetime/);

const admin = readFileSync(
  join(
    root,
    "components/app/sales-partner-commercial/SalesPartnerSellerCommissionTermsAdminPanel.tsx",
  ),
  "utf8",
);
assert.match(admin, /SalesPartnerFuturePurchaseCommissionSection/);

const section = readFileSync(
  join(
    root,
    "components/app/sales-partner-commercial/SalesPartnerFuturePurchaseCommissionSection.tsx",
  ),
  "utf8",
);
assert.match(section, /disabled=\{saving \|\| !coreReady\}/);
assert.match(section, /if \(!coreReady\)/);

const appApi = readFileSync(
  join(root, "app/api/app/sales-partner/future-purchase-commission/route.ts"),
  "utf8",
);
assert.match(appApi, /error: "unauthorized"/);
assert.doesNotMatch(appApi, /error: "Unauthorized"/);
assert.match(appApi, /future_purchase_policy_writer_not_activated/);

const generateApi = readFileSync(
  join(root, "app/api/app/sales-partner/seller-commission-terms/generate/route.ts"),
  "utf8",
);
assert.match(generateApi, /FUTURE_PURCHASE_COMMISSION_CORE\.getMerchant/);
assert.match(generateApi, /get_sales_partner_attribution_policy/);
assert.match(generateApi, /futurePurchasePolicy/);

const platformApi = readFileSync(
  join(root, "app/api/platform/sellers/future-purchase-commission/route.ts"),
  "utf8",
);
assert.match(platformApi, /FUTURE_PURCHASE_COMMISSION_CORE\.getAipify/);
assert.match(platformApi, /future_purchase_policy_writer_not_activated/);

const rollback = readFileSync(
  join(
    root,
    "docs/platform/sql-candidates/sales_partner_future_purchase_commission_v1_rollback.sql",
  ),
  "utf8",
);
assert.match(rollback, /APPLY_BLOCKED sales_partner_future_purchase_commission_v1_rollback/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const dict = JSON.parse(
    readFileSync(join(root, `locales/${locale}/customer-app/growthPartners.json`), "utf8"),
  ) as {
    salesPartnerCommercial?: {
      futurePurchaseCommission?: { title?: string; writerPendingBody?: string };
      sellerCommissionTerms?: { kompisPrompt?: string };
      approvedSeller?: {
        customersQualificationNote?: string;
        customersAttributionDurationNote?: string;
        commissionRenewalsBody?: string;
        commissionHeroSupport?: string;
      };
    };
  };
  assert.ok(dict.salesPartnerCommercial?.futurePurchaseCommission?.title);
  assert.ok(dict.salesPartnerCommercial?.futurePurchaseCommission?.writerPendingBody);
  assert.doesNotMatch(
    dict.salesPartnerCommercial?.futurePurchaseCommission?.writerPendingBody ?? "",
    /protected update|beskyttet|skyddade|beskyttede|chronion|захищене|protegida|Core|SQL/i,
  );
  assert.ok(dict.salesPartnerCommercial?.approvedSeller?.customersQualificationNote);
  assert.ok(dict.salesPartnerCommercial?.approvedSeller?.customersAttributionDurationNote);
  assert.ok(dict.salesPartnerCommercial?.approvedSeller?.commissionRenewalsBody);
  assert.ok(dict.salesPartnerCommercial?.approvedSeller?.commissionHeroSupport);
  assert.ok(dict.salesPartnerCommercial?.sellerCommissionTerms?.kompisPrompt);
  assert.match(
    dict.salesPartnerCommercial?.sellerCommissionTerms?.kompisPrompt ?? "",
    /renewal|fornyelse|förnyelse|odnowienia|поновлення|renovación/i,
  );
  assert.doesNotMatch(
    dict.salesPartnerCommercial?.approvedSeller?.customersQualificationNote ?? "",
    /all future purchases|alle fremtidige kjøp/i,
  );
}

console.log("future-purchase-commission-policy.test.ts: ok");
