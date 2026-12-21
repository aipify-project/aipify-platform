/**
 * Seller compact catalog + shared commercial card contracts — Agent 1 seller catalog V1.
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
assert.match(panelSrc, /data-seller-products-panel="compact-v1"/);
assert.match(panelSrc, /data-seller-products-view="compact-list"/);
assert.match(panelSrc, /sellerProductsKompisHint/);
assert.match(panelSrc, /sellerDetailHref/);
assert.match(panelSrc, /view=seller/);
assert.match(panelSrc, /sellerProductsColName/);
assert.match(panelSrc, /sellerProductsColCommission/);
assert.match(panelSrc, /sellerProductsColCommissionMonth/);
assert.match(panelSrc, /sellerProductsColCommissionYear/);
assert.match(panelSrc, /groupSellerSalesRowsForSelectedInterval/);
assert.doesNotMatch(panelSrc, /data-seller-products-view="card"/);
assert.doesNotMatch(panelSrc, /Aipify Voice/);

const productsPage = read("app/app/sales-partner/products/page.tsx");
assert.match(productsPage, /loadSellerAipifyCatalogForPanel/);
assert.match(productsPage, /SalesPartnerSellerSalesProductsPanel/);
assert.doesNotMatch(productsPage, /partners\/catalog/);

const explore = read("app/app/explore/page.tsx");
assert.match(explore, /view === "seller"/);
assert.match(explore, /sellerView/);

const details = read("components/app/catalog/ProductStoreDetails.tsx");
assert.match(details, /sellerView/);
assert.match(details, /\/app\/sales-partner\/products/);
assert.match(details, /backToSellerProducts/);

const plans = read("components/app/catalog/ProductStorePlans.tsx");
assert.match(plans, /sellerView/);
assert.match(plans, /sellerPricingNote/);
assert.match(plans, /if \(sellerView\) return/);
assert.match(plans, /planSavingsText && activeInterval === "year"/);
assert.doesNotMatch(plans, /activeInterval === "month" \|\| activeInterval === "year"/);

const marketplace = read("lib/product-catalog/marketplace-readiness-contract.ts");
assert.match(marketplace, /aipify\.catalog\.provider_scoped\.read\.v1/);
assert.match(marketplace, /marketplaceActivation: false/);
assert.match(marketplace, /AIPIFY_CATALOG_PROVIDER_ID/);

const sharedCard = read("components/shared/commercial-product-card/CommercialProductCard.tsx");
assert.match(sharedCard, /data-commercial-product-card="shared-v2"/);

const storeCard = read("components/app/catalog/AppProductStoreCard.tsx");
assert.match(storeCard, /data-product-store-card="global-v1"/);

const journey = read("lib/app-commerce/commercial-journey-readiness-v2.ts");
assert.match(journey, /overallComplete: false/);
assert.match(journey, /YES_PRODUCTION_CHECKOUT_FLAGS/);
assert.match(journey, /YES_FIRST_ORDINARY_APP_PURCHASE/);
assert.match(journey, /YES_DESIGN_PACK_CHECKOUT_LIVE/);
assert.match(journey, /activationOrder/);

const indexSrc = read("lib/app-commerce/index.ts");
assert.match(indexSrc, /sellerRowToCommercialProductCard/);

for (const loc of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const path = join(root, `locales/${loc}/customer-app/growthPartners.json`);
  assert.ok(existsSync(path), path);
  const dict = JSON.parse(readFileSync(path, "utf8"));
  const sp = dict.salesPartnerCommercial.sellerProducts;
  for (const key of [
    "title",
    "subtitle",
    "kompisHint",
    "commissionZero",
    "commissionDataUnavailable",
    "oneTime",
    "academyHint",
    "intervalMonth",
    "intervalYear",
    "colName",
    "colPrice",
    "colCommission",
    "colCommissionMonth",
    "colCommissionYear",
    "noIntervalVariant",
    "colLink",
  ]) {
    assert.equal(typeof sp[key], "string", `${loc}.${key}`);
    assert.ok(String(sp[key]).length > 0, `${loc}.${key} empty`);
  }
  const catalogPath = join(root, `locales/${loc}/customer-app/customerCatalog.json`);
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8")).customerCatalog;
  assert.equal(typeof catalog.backToSellerProducts, "string", `${loc}.backToSellerProducts`);
  assert.equal(typeof catalog.sellerPricingNote, "string", `${loc}.sellerPricingNote`);
}

assert.match(
  read("locales/no/customer-app/growthPartners.json"),
  /Produkter du kan selge/,
);

console.log("commercial-product-card.test.ts: ok");
