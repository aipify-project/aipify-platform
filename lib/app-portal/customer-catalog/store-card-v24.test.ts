/**
 * V24 product store card contract — visual standard + copy + Core title preference.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_STORE_BRAND_LOGO_SRC } from "@/lib/app-portal/customer-catalog/brand-assets";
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

assert.match(cardSrc, /aspect-video/);
assert.match(cardSrc, /APP_STORE_BRAND_LOGO_SRC/);
assert.match(cardSrc, /onOpenInfo/);
assert.doesNotMatch(cardSrc, /Sell Aipify/);
assert.match(catalogSrc, /AppProductStoreCard/);
assert.match(catalogSrc, /md:grid-cols-2 xl:grid-cols-3/);
assert.match(catalogSrc, /resolveCatalogProductTitle/);
assert.match(catalogSrc, /salesPartnerBenefits/);
assert.match(modalSrc, /showModal/);
assert.match(modalSrc, /APP_STORE_BRAND_LOGO_SRC/);
assert.ok(APP_STORE_BRAND_LOGO_SRC.startsWith("/website-kompis/"));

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
}

assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerDescription,
  "Bygg ditt eget selgernettverk.",
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerBenefit1,
  "Egen registreringsside",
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
