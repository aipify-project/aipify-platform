import assert from "node:assert/strict";
import {
  assertChannelIsolation,
  blockedPercentCommission,
  buildUnifiedCatalog,
  filterAppStoreProducts,
  filterSalesCatalogProducts,
} from "./merge";
import { PRODUCT_CATALOG_FIELD_OWNERSHIP } from "./field-ownership";
import {
  isPercentCommissionActivatable,
  PERCENT_COMMISSION_STATUS,
} from "./percent-commission-contract";
import { CANONICAL_PRODUCT_REGISTRY } from "./registry";

assert.ok(CANONICAL_PRODUCT_REGISTRY.some((p) => p.sku === "AIP-KOMPIS-WEB"));
assert.ok(CANONICAL_PRODUCT_REGISTRY.some((p) => p.productKey === "design_pack"));
assert.ok(CANONICAL_PRODUCT_REGISTRY.some((p) => p.sku === "AIP-DESIGN-PACK"));
const designPack = CANONICAL_PRODUCT_REGISTRY.find((p) => p.productKey === "design_pack");
assert.equal(designPack?.category, "addons");
assert.equal(designPack?.heroImagePath, "/brand/design-pack-product-visual.png");
assert.ok(CANONICAL_PRODUCT_REGISTRY.every((p) => p.copy.en && p.copy.no));
assert.ok(
  designPack &&
    (["en", "no", "sv", "da", "pl", "uk", "es"] as const).every(
      (locale) => designPack.copy[locale]?.localeApproved === true,
    ),
);
assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.publishApp, "core_csp_sales_products");
assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.publishSale, "core_csp_sales_products");
assert.equal(PRODUCT_CATALOG_FIELD_OWNERSHIP.percentCommission, "blocked_needs_owner_contract");
assert.equal(PERCENT_COMMISSION_STATUS, "core_blocked");
assert.equal(isPercentCommissionActivatable(), false);
assert.equal(blockedPercentCommission().blockedReason, "needs_core_contract");

const both = buildUnifiedCatalog({
  locale: "no",
  coreProducts: [
    {
      id: "uuid-web",
      productKey: "kompis_web",
      currency: "NOK",
      fixedCommissionAmount: 500,
      published: true,
    },
    {
      id: "uuid-voice",
      productKey: "aipify_voice",
      currency: "NOK",
      fixedCommissionAmount: 300,
      published: true,
    },
  ],
  entitlements: [{ productKey: "kompis_web", active: true }],
});

const app = filterAppStoreProducts(both);
const sale = filterSalesCatalogProducts(both);

assert.ok(app.every((p) => p.app.visibleInStore));
assert.ok(sale.every((p) => p.sale.visibleInStore));
assert.ok(!app.some((p) => p.productKey === "kompis_web"), "Core row without publish_app must not invent APP listing");
assert.ok(!app.some((p) => p.productKey === "aipify_voice"), "SALE-only voice must not appear in APP store");
assert.ok(sale.some((p) => p.productKey === "aipify_voice"));
assert.ok(sale.some((p) => p.productKey === "kompis_web"));

const isolation = assertChannelIsolation(both);
assert.ok(isolation.saleOnlyKeys.includes("aipify_voice"));
// Core rows without publish_app must not invent APP listing via registry.
assert.ok(!isolation.registryFallbackAppKeys.includes("kompis_web"));
assert.ok(!isolation.registryFallbackAppKeys.includes("aipify_voice"));

const web = both.find((p) => p.productKey === "kompis_web");
assert.equal(web?.purchaseReadiness, "active_open");
assert.equal(web?.app.source, "none");
assert.equal(web?.app.status, "blocked_needs_sql");
assert.equal(web?.app.visibleInStore, false);
assert.equal(web?.sale.source, "core");
assert.equal(web?.commission.kind, "fixed");
if (web?.commission.kind === "fixed") {
  assert.equal(web.commission.amount, 500);
}
assert.equal(web?.customerPrice.status, "planned_not_stripe_live");
assert.equal(web?.customerPrice.fromYearly, 5990);
assert.equal(web?.variants.length, 3);
assert.equal(web?.variants[0]?.quotaValue, 150);
assert.equal(web?.variants[1]?.quotaValue, 2500);
assert.equal(web?.variants[2]?.quotaValue, 10000);
assert.match(web?.description ?? "", /Aipify /);

const saleOnlyDraft = buildUnifiedCatalog({
  locale: "en",
  coreProducts: [
    {
      id: "uuid-web",
      productKey: "kompis_web",
      currency: "NOK",
      fixedCommissionAmount: 500,
      published: false,
    },
  ],
});
assert.equal(filterSalesCatalogProducts(saleOnlyDraft).length, 0);
assert.ok(!filterAppStoreProducts(saleOnlyDraft).some((p) => p.productKey === "kompis_web"));

// No Core rows + channel not applied → controlled registry fallback for default APP products only.
const registryOnly = buildUnifiedCatalog({ locale: "en", coreProducts: [] });
assert.ok(
  assertChannelIsolation(registryOnly).registryFallbackAppKeys.includes("kompis_web"),
);
assert.ok(filterAppStoreProducts(registryOnly).some((p) => p.productKey === "kompis_web"));

// Core APP channel applied with 0 publish_app rows → honest empty APP store (no registry seed).
const coreEmptyChannel = buildUnifiedCatalog({
  locale: "en",
  coreProducts: [],
  coreChannelApplied: true,
});
assert.equal(filterAppStoreProducts(coreEmptyChannel).length, 0);
assert.equal(assertChannelIsolation(coreEmptyChannel).registryFallbackAppKeys.length, 0);

const withCoreApp = buildUnifiedCatalog({
  locale: "en",
  coreProducts: [
    {
      id: "uuid-web",
      productKey: "kompis_web",
      currency: "NOK",
      fixedCommissionAmount: 500,
      published: true,
      publishApp: false,
      publishSale: true,
      productType: "main",
      categoryId: "kompis",
      dependsOnProductKeys: [],
    },
    {
      id: "uuid-voice",
      productKey: "aipify_voice",
      currency: "NOK",
      fixedCommissionAmount: 300,
      published: true,
      publishApp: true,
      publishSale: true,
      productType: "addon",
      categoryId: "voice",
      dependsOnProductKeys: ["kompis_web"],
    },
  ],
  coreChannelApplied: true,
});
const coreApp = withCoreApp.find((p) => p.productKey === "kompis_web");
assert.equal(coreApp?.app.source, "core");
assert.equal(coreApp?.app.visibleInStore, false);
assert.equal(coreApp?.storeCategoryId, "kompis");
assert.equal(coreApp?.productType, "main");
assert.ok(!filterAppStoreProducts(withCoreApp).some((p) => p.productKey === "kompis_web"));
assert.ok(filterAppStoreProducts(withCoreApp).some((p) => p.productKey === "aipify_voice"));
const voiceApp = filterAppStoreProducts(withCoreApp).find((p) => p.productKey === "aipify_voice");
assert.deepEqual(voiceApp?.dependsOnProductKeys, ["kompis_web"]);
assert.equal(voiceApp?.productType, "addon");
assert.ok(filterSalesCatalogProducts(withCoreApp).some((p) => p.productKey === "kompis_web"));

const spanish = buildUnifiedCatalog({ locale: "es", coreProducts: [] });
assert.ok(
  spanish.every(
    (p) =>
      typeof p.title === "string" &&
      p.title.length > 0 &&
      p.localeApproved === true,
  ),
);

const skus = CANONICAL_PRODUCT_REGISTRY.map((p) => p.sku);
assert.equal(new Set(skus).size, skus.length, "SKU uniqueness");
const keys = CANONICAL_PRODUCT_REGISTRY.map((p) => p.productKey);
assert.equal(new Set(keys).size, keys.length, "productKey uniqueness");

// Core channel applied + no design_pack publish_app → must not invent APP listing.
const coreEmptyDesign = buildUnifiedCatalog({
  locale: "en",
  coreChannelApplied: true,
  coreProducts: [
    {
      id: "csp-web",
      productKey: "kompis_web",
      title: "Buddy Web",
      currency: null,
      fixedCommissionAmount: null,
      published: false,
      publishSale: false,
      publishApp: true,
      productType: "subscription",
      categoryId: "kompis",
      dependsOnProductKeys: [],
      updatedAt: null,
    },
  ],
});
assert.ok(
  !filterAppStoreProducts(coreEmptyDesign).some((p) => p.productKey === "design_pack"),
  "Core channel applied without design_pack publish_app must hide Design Pack",
);
const dpHidden = coreEmptyDesign.find((p) => p.productKey === "design_pack");
assert.equal(dpHidden?.app.visibleInStore, false);
assert.equal(dpHidden?.app.source, "core");
assert.equal(dpHidden?.purchaseReadiness, "info_only");
assert.equal(dpHidden?.customerPrice.status, "unavailable");

console.log("unified-catalog.test.ts: ok");
