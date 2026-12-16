import assert from "node:assert/strict";
import {
  catalogProductIdToCoreKey,
  resolveCustomerCatalogAgainstCoreApp,
} from "./core-app-channel-filter";
import type { CustomerCatalog } from "./model";
import type { UnifiedCatalogProduct } from "@/lib/product-catalog/types";

assert.equal(catalogProductIdToCoreKey("website_kompis"), "kompis_web");
assert.equal(catalogProductIdToCoreKey("sales_partner"), "sales_partner_commercial");
assert.equal(catalogProductIdToCoreKey("aipify_storage"), "aipify_storage");

function card(id: string, state: "active" | "not_licensed" | "coming_later" = "not_licensed") {
  return {
    id,
    categoryId: "addons",
    titleKey: null as null,
    title: id,
    descriptionKey: null as null,
    description: null as null,
    imagePath: null as null,
    state,
    lifetime: false,
    prices: [],
    features: [] as string[],
    dependsOnProductKeys: [] as string[],
    openHref: null as null,
    checkoutEnabled: false,
  };
}

const sealedCatalog: CustomerCatalog = {
  billingUnavailable: false,
  categories: [
    { id: "all", labelKey: null, label: null, count: 3 },
    { id: "mine", labelKey: null, label: null, count: 1 },
  ],
  products: [
    card("website_kompis", "active"),
    card("aipify_booking", "coming_later"),
    card("aipify_storage", "coming_later"),
  ],
};

const coreWeb: UnifiedCatalogProduct = {
  productKey: "kompis_web",
  sku: "AIP-KOMPIS-WEB",
  category: "kompis",
  storeCategoryId: "kompis",
  productType: "main",
  dependsOnProductKeys: [],
  title: "Kompis Web",
  tagline: "",
  description: "",
  localeApproved: true,
  logoSrc: null,
  heroImagePath: null,
  accent: "violet",
  letter: "W",
  openHref: null,
  moduleKey: "website_kompis",
  app: { status: "published", visibleInStore: true, source: "core" },
  sale: { status: "published", visibleInStore: true, source: "core" },
  customerPrice: { status: "unavailable", fromMonthly: null, fromYearly: null, currency: "NOK" },
  variants: [],
  commission: { kind: "unknown" },
  coreProductId: "uuid-web",
  purchaseReadiness: "active_open",
  entitlementActive: true,
  updatedAt: null,
  contentSource: "core",
};

{
  const filtered = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: true,
    coreAppProducts: [coreWeb],
  });
  assert.equal(filtered.products.length, 1);
  assert.equal(filtered.products[0]?.id, "website_kompis");
  assert.equal(filtered.categories.find((c) => c.id === "all")?.count, 1);
}

{
  // Core unavailable → fail-closed (no unauthorized sealed products).
  const failClosed = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: false,
    coreAppProducts: [],
  });
  assert.equal(failClosed.products.length, 0);
}

{
  // Core unavailable + entitled → entitled only.
  const entitledOnly = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: false,
    coreAppProducts: [],
    entitledProductKeys: new Set(["kompis_web"]),
  });
  assert.equal(entitledOnly.products.length, 1);
  assert.equal(entitledOnly.products[0]?.id, "website_kompis");
}

{
  // Zero APP-published while Core channel is live → keep sealed (migration bridge).
  const emptyCore = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: true,
    coreAppProducts: [],
  });
  assert.equal(emptyCore.products.length, 3);
}

{
  // Entitled-only does not empty sealed when Core has zero APP publications.
  const entitledBridge = resolveCustomerCatalogAgainstCoreApp({
    catalog: sealedCatalog,
    coreChannelApplied: true,
    coreAppProducts: [],
    entitledProductKeys: new Set(["aipify_storage"]),
  });
  assert.equal(entitledBridge.products.length, 3);
}

console.log("core-app-channel-filter.test.ts: ok");
