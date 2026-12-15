/**
 * Shared commercial product card + seller view preference — Agent 1 E2E V2.
 * Filesystem contract (no tsx IPC) + JSON locale checks.
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

const cardHelper = read("lib/app-commerce/commercial-product-card.ts");
assert.match(cardHelper, /COMMERCIAL_PRODUCT_VIEW_PREFERENCE_KEY/);
assert.match(cardHelper, /aipify\.commercial\.product_view\.v1/);
assert.match(cardHelper, /sellerRowToCommercialProductCard/);
assert.match(cardHelper, /audience: "seller"/);
assert.match(cardHelper, /primaryAction: row\.canPromote \? "copy_link"/);

const panelSrc = read(
  "components/app/sales-partner-commercial/SalesPartnerSellerSalesProductsPanel.tsx",
);
assert.match(panelSrc, /CommercialProductCard/);
assert.match(panelSrc, /data-seller-products-view="card"/);
assert.match(panelSrc, /data-seller-products-view="list"/);
assert.match(panelSrc, /writeCommercialProductViewPreference/);
assert.match(panelSrc, /xl:grid-cols-3 2xl:grid-cols-4/);
assert.match(panelSrc, /sellerProductsKompisHint/);

const sharedCard = read("components/shared/commercial-product-card/CommercialProductCard.tsx");
assert.match(sharedCard, /data-commercial-product-card="shared-v2"/);
assert.match(sharedCard, /data-product-store-card-family="commercial-v2"/);
assert.match(sharedCard, /min-h-12/);

const storeCard = read("components/app/catalog/AppProductStoreCard.tsx");
assert.match(storeCard, /data-product-store-card="global-v1"/);
assert.match(storeCard, /data-product-store-card-family="commercial-v2"/);
assert.match(storeCard, /rounded-2xl/);
assert.match(storeCard, /text-xl/);
assert.match(storeCard, /min-h-12/);

const premium = read("components/shared/product-catalog/PremiumProductCatalogCard.tsx");
assert.match(premium, /data-product-store-card-family="commercial-v2"/);

const stripeStatus = read("lib/app-commerce/stripe-live-reconcile-status-v2.ts");
assert.match(stripeStatus, /verifiedAgainstLive: false/);
assert.match(stripeStatus, /sales_partner_starter_month/);
assert.match(stripeStatus, /STRIPE_SECRET_KEY/);

const journey = read("lib/app-commerce/commercial-journey-readiness-v2.ts");
assert.match(journey, /overallComplete: false/);
assert.match(journey, /YES_PRODUCTION_LIVE_STRIPE_PRICES/);
assert.match(journey, /YES_FIRST_ORDINARY_APP_PURCHASE/);
assert.match(journey, /YES_DESIGN_PACK_CHECKOUT_LIVE/);
assert.match(journey, /activationOrder/);

const indexSrc = read("lib/app-commerce/index.ts");
assert.match(indexSrc, /getCommercialJourneyReadinessV2/);
assert.match(indexSrc, /getStripeLiveReconcileStatusV2/);
assert.match(indexSrc, /sellerRowToCommercialProductCard/);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const path = join(root, `locales/${loc}/customer-app/growthPartners.json`);
  assert.ok(existsSync(path), path);
  const dict = JSON.parse(readFileSync(path, "utf8"));
  const sp = dict.salesPartnerCommercial.sellerProducts;
  for (const key of [
    "viewLabel",
    "viewCard",
    "viewList",
    "openDetails",
    "copied",
    "sellerBadge",
    "kompisHint",
  ]) {
    assert.equal(typeof sp[key], "string", `${loc}.${key}`);
    assert.ok(String(sp[key]).length > 0, `${loc}.${key} empty`);
  }
}

console.log("commercial-product-card.test.ts: ok");
