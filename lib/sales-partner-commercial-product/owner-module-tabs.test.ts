import assert from "node:assert/strict";
import {
  SALES_PARTNER_OWNER_ROUTE_ALIASES,
  SALES_PARTNER_OWNER_TABS,
  resolveSalesPartnerOwnerTab,
} from "./owner-module-tabs";
import {
  exampleCommissionMajor,
  validateMerchantCommissionRuleDraft,
} from "./commission-rules";
import { validateRecruitmentLandingDraft } from "./recruitment-landing";
import {
  listCustomerFacingMerchantIntegrations,
  listMerchantIntegrationReadiness,
  validateMerchantConversionIngest,
} from "./merchant-conversion";
import {
  normalizeRecruitmentSlug,
  resolvePublicRecruitmentPage,
} from "./public-recruitment-page";
import { resolveMerchantLedgerStatus } from "./merchant-ledger-status";
import { readFileSync } from "node:fs";
import { join } from "node:path";

assert.equal(SALES_PARTNER_OWNER_TABS.length, 6);
assert.deepEqual(
  SALES_PARTNER_OWNER_TABS.map((t) => t.id),
  ["overview", "sellers", "sales", "marketing", "communication", "settings"],
);
assert.equal(resolveSalesPartnerOwnerTab("/app/sales-partner/sales"), "sales");
assert.equal(resolveSalesPartnerOwnerTab("/app/sales-partner/marketing?tab=links"), "marketing");
assert.equal(
  SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/commissions"],
  "/app/sales-partner/sales?tab=commissions",
);
assert.equal(
  SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/products"],
  "/app/sales-partner/sales?tab=products",
);
assert.equal(
  SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/sales?tab=rules"],
  "/app/sales-partner/settings?tab=commission",
);

const fixed = validateMerchantCommissionRuleDraft({
  mode: "fixed",
  fixedAmountMajor: 50,
  currency: "nok",
  exampleOrderNetMajor: 1000,
});
assert.equal(fixed.ok, true);
if (fixed.ok) {
  assert.equal(fixed.value.currency, "NOK");
  assert.equal(exampleCommissionMajor(fixed.value), 50);
}

const pct = validateMerchantCommissionRuleDraft({
  mode: "percent",
  percentOfEligible: 10,
  exampleOrderNetMajor: 1000,
});
assert.equal(pct.ok, true);
if (pct.ok) assert.equal(exampleCommissionMajor(pct.value), 100);

const badRecruit = validateRecruitmentLandingDraft({
  companyDisplayName: "",
  programDisplayName: "X",
  headline: "Hi",
  intro: "Intro",
});
assert.equal(badRecruit.ok, false);

const goodRecruit = validateRecruitmentLandingDraft({
  companyDisplayName: "Acme",
  programDisplayName: "Acme Sellers",
  headline: "Join us",
  intro: "Promote our store",
  destinationWebsiteUrl: "https://shop.example",
});
assert.equal(goodRecruit.ok, true);

const conv = validateMerchantConversionIngest({
  provider: "local_fixture",
  providerEventId: "evt_1",
  providerOrderId: "ord_1",
  eventKind: "order_paid",
  currency: "NOK",
  netEligibleMajor: 250,
  occurredAtIso: new Date().toISOString(),
});
assert.equal(conv.ok, true);
if (conv.ok) assert.equal(conv.idempotencyKey, "local_fixture:evt_1");

assert.ok(listMerchantIntegrationReadiness().some((r) => r.provider === "shopify" && !r.operational));
assert.ok(
  listMerchantIntegrationReadiness().every(
    (r) => r.provider !== "local_fixture" || r.operational === false,
  ),
);
const customerFacing = listCustomerFacingMerchantIntegrations();
assert.equal(
  customerFacing.length,
  listMerchantIntegrationReadiness().filter((r) => r.provider !== "local_fixture").length,
);
assert.ok(customerFacing.some((r) => r.provider === "shopify"));
assert.deepEqual(
  customerFacing.map((r) => r.provider).sort(),
  ["generic_webhook", "shopify", "woocommerce"],
);
assert.equal(normalizeRecruitmentSlug("My Program!"), null);
assert.equal(normalizeRecruitmentSlug("acme-sellers"), "acme-sellers");
assert.equal(
  resolvePublicRecruitmentPage({ slug: "acme", published: false, snapshot: null }).ok,
  false,
);

const nav = readFileSync(join(process.cwd(), "lib/app-portal/nav-config.ts"), "utf8");
assert.match(nav, /salesPartnerMarketing/);
assert.match(nav, /salesPartnerSettings/);
const moduleNavBlock = nav.slice(
  nav.indexOf("export const SALES_PARTNER_MODULE_NAV"),
  nav.indexOf("export const SALES_PARTNER_SECONDARY_NAV"),
);
assert.doesNotMatch(moduleNavBlock, /id: "salesPartnerProducts"/);
assert.match(moduleNavBlock, /id: "salesPartnerSales"/);
assert.match(moduleNavBlock, /id: "salesPartnerMarketing"/);
assert.match(moduleNavBlock, /id: "salesPartnerSettings"/);

assert.equal(resolveMerchantLedgerStatus("sales").kind, "empty");
assert.equal(resolveMerchantLedgerStatus("commissions", { rowCount: 0 }).kind, "empty");
assert.equal(resolveMerchantLedgerStatus("commissions", { rowCount: 3 }).kind, "populated");

console.log("sales-partner-commercial-product/owner-module-tabs.test.ts: ok");
