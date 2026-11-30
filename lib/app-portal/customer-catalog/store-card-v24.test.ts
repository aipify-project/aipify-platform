/**
 * Product store card contract — global branded card + four-column grid.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_STORE_BRAND_LOGO_SRC } from "@/lib/app-portal/customer-catalog/brand-assets";
import { resolveAppStoreProductIconKind } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { buildCustomerCatalog } from "./model";

const cardSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/AppProductStoreCard.tsx"),
  "utf8",
);
const catalogSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/CustomerProductCatalog.tsx"),
  "utf8",
);
const modalSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/AppProductInfoModal.tsx"),
  "utf8",
);

assert.match(cardSrc, /data-product-store-card="global-v1"/);
assert.match(cardSrc, /APP_STORE_BRAND_LOGO_SRC/);
assert.match(cardSrc, /HEADER_HEIGHT_PX/);
assert.match(cardSrc, /LOGO_MAX_WIDTH_PX/);
assert.match(cardSrc, /onOpenInfo/);
assert.match(cardSrc, /bg-\[#16954B\]/);
assert.doesNotMatch(cardSrc, /aspect-video/);
assert.doesNotMatch(cardSrc, /resolveAppStoreHeroSrc/);
assert.doesNotMatch(cardSrc, /Sell Aipify/);
assert.match(catalogSrc, /AppProductStoreCard/);
assert.match(catalogSrc, /min-\[1200px\]:grid-cols-4/);
assert.match(catalogSrc, /resolveCatalogProductTitle/);
assert.match(catalogSrc, /resolveCatalogProductDescription\(product, labels, locale\)/);
assert.match(catalogSrc, /kompisWebBenefits|resolveCatalogProductBenefits/);
assert.match(modalSrc, /showModal/);
assert.match(modalSrc, /APP_STORE_BRAND_LOGO_SRC/);
assert.match(modalSrc, /pricingHeading/);
assert.ok(APP_STORE_BRAND_LOGO_SRC.startsWith("/website-kompis/"));

assert.equal(
  resolveAppStoreProductIconKind({ id: "website_kompis", titleKey: "kompisWeb" }),
  "monitor",
);
assert.equal(
  resolveAppStoreProductIconKind({ id: "kompis_bedrift", titleKey: "kompisBedrift" }),
  "building",
);
assert.equal(
  resolveAppStoreProductIconKind({ id: "sales_partner", titleKey: "salesPartner" }),
  "chart",
);
assert.equal(
  resolveAppStoreProductIconKind({ id: "design_pack", titleKey: "designPack" }),
  "palette",
);
assert.equal(resolveAppStoreProductIconKind({ id: "future_widget", titleKey: null }), "package");

const locales = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
for (const locale of locales) {
  const catalog = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/customerCatalog.json`), "utf8"),
  ).customerCatalog;
  assert.equal(typeof catalog.productInfo, "string");
  assert.ok(catalog.productInfo.length > 2);
  assert.equal(catalog.salesPartnerTitle, "Sales Partner");
  assert.doesNotMatch(catalog.salesPartnerDescription, /Sell Aipify|Selg Aipify/i);
  assert.ok(catalog.salesPartnerDescription.length > 8);
  assert.ok(String(catalog.salesPartnerBenefit1).length > 2);
  assert.ok(String(catalog.salesPartnerBenefit2).length > 2);
  assert.ok(String(catalog.salesPartnerBenefit3).length > 2);
  assert.ok(String(catalog.kompisWebBenefit1).length > 2);
  assert.ok(String(catalog.kompisBedriftBenefit1).length > 2);
  assert.ok(String(catalog.designPackBenefit1).length > 2);
}

assert.match(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerDescription,
  /selgernettverk/i,
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.stateLifetime,
  "Livstidslisens",
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerBenefit1,
  "10 aktive selgere",
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/en/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerBenefit1,
  "10 active sellers",
);

const withCoreTitle = buildCustomerCatalog({
  billing: {
    catalog_products: [
      {
        id: "website_kompis",
        published: true,
        name: "Core Web Title",
        description: "Core published description for visitors.",
        features: ["Benefit one", "Benefit two", "Benefit three"],
        image_path: "/brand/kompis-web-product-visual.png",
        price_status: "published",
        monthly: {
          offer_id: "offer_web_month",
          price_status: "published",
          amount: 299,
          currency: "NOK",
        },
      },
    ],
  },
  access: {
    webKind: "no_module",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  billingUnavailable: false,
  commerceCheckoutEnabled: true,
});
const web = withCoreTitle.products.find((p) => p.id === "website_kompis");
assert.equal(web?.title, "Core Web Title");
assert.equal(web?.description, "Core published description for visitors.");
assert.equal(web?.features.length, 3);
assert.equal(web?.imagePath, "/brand/kompis-web-product-visual.png");

const lifetimeOwned = buildCustomerCatalog({
  billing: { catalog_products: [] },
  access: {
    webKind: "known_plan",
    webPlan: "pro",
    bedrift: "not_licensed",
    salesPartnerCommercial: "licensed",
  },
  license: { licenseStatus: "lifetime", planName: "Lifetime" },
  billingUnavailable: false,
});
assert.equal(lifetimeOwned.products.find((p) => p.id === "website_kompis")?.lifetime, true);
assert.equal(
  lifetimeOwned.products.find((p) => p.id === "sales_partner")?.checkoutEnabled,
  false,
);
assert.equal(
  lifetimeOwned.products.find((p) => p.id === "sales_partner")?.openHref,
  "/app/sales-partner",
);

assert.match(
  readFileSync(join(process.cwd(), "app/platform/product/management/page.tsx"), "utf8"),
  /redirect\("\/platform\/sellers\/products"\)/,
);
assert.match(
  readFileSync(
    join(process.cwd(), "components/shared/product-catalog/PremiumProductCatalogCard.tsx"),
    "utf8",
  ),
  /APP_STORE_BRAND_LOGO_SRC/,
);

console.log("store-card-v24.test.ts: ok");
