/**
 * Product store card contract — global branded card + four-column grid.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP_STORE_BRAND_LOGO_SRC } from "@/lib/app-portal/customer-catalog/brand-assets";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { buildCustomerCatalog } from "./model";

const cardSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/AppProductStoreCard.tsx"),
  "utf8",
);
const catalogSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/CustomerProductCatalog.tsx"),
  "utf8",
);
const detailsSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/ProductStoreDetails.tsx"),
  "utf8",
);

assert.match(cardSrc, /data-product-store-card="global-v1"/);
assert.match(cardSrc, /ProductStoreMedia/);
assert.match(cardSrc, /AipifyIconTile/);
assert.match(cardSrc, /detailsHref/);
assert.match(cardSrc, /STORE_MEDIA_ASPECT_CLASS|aspect-\[2\.15\/1\]/);
assert.doesNotMatch(cardSrc, /Sell Aipify/);
assert.match(catalogSrc, /AppProductStoreCard/);
assert.match(catalogSrc, /STORE_CARD_GRID_CLASS/);
assert.match(catalogSrc, /resolveCatalogProductTitle/);
assert.match(catalogSrc, /resolveCatalogProductDescription\(product, labels, locale\)/);
assert.match(catalogSrc, /kompisWebBenefits|resolveCatalogProductBenefits/);
assert.doesNotMatch(detailsSrc, /showModal|<dialog/);
assert.doesNotMatch(detailsSrc, /AppSectionTabs/);
assert.match(detailsSrc, /data-product-store-sales-page="v1"/);
assert.match(detailsSrc, /ProductStorePlans/);
assert.match(detailsSrc, /pricingHeading/);
assert.ok(APP_STORE_BRAND_LOGO_SRC.startsWith("/website-kompis/"));

assert.equal(
  resolveAppStoreProductIconId({ id: "website_kompis", titleKey: "kompisWeb" }),
  "product.kompis_web",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "kompis_bedrift", titleKey: "kompisBedrift" }),
  "product.kompis_business",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "sales_partner", titleKey: "salesPartner" }),
  "product.sales_partner",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "design_pack", titleKey: "designPack" }),
  "product.design_pack",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "aipify_booking", titleKey: "aipifyBooking" }),
  "product.booking",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "aipify_rental", titleKey: "aipifyRental" }),
  "product.rental",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "aipify_storage", titleKey: "aipifyStorage" }),
  "product.storage",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "faq_space_pack", titleKey: "faqSpacePack" }),
  "product.faq_space",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "product_space_pack", titleKey: "productSpacePack" }),
  "product.product_space",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "extra_domain", titleKey: "extraDomain" }),
  "product.extra_domain",
);
assert.equal(
  resolveAppStoreProductIconId({ id: "extra_employee", titleKey: "extraEmployee" }),
  "product.extra_employee",
);
assert.equal(resolveAppStoreProductIconId({ id: "future_widget", titleKey: null }), "product.generic");
assert.doesNotMatch(detailsSrc, /integrationsBody|securityBody|faqIntro/);
assert.match(detailsSrc, /gettingStartedHeading|FOUNDATION_NAV_BINDINGS/);
assert.doesNotMatch(detailsSrc, /faqPurchaseQ|labels\.faq\b/);
assert.doesNotMatch(cardSrc, /labels\.productInfo/);
assert.match(cardSrc, /One primary CTA/);
assert.equal(typeof JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
).customerCatalog.orderNowYear, "string");
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.orderNowYear,
  "Bestill Nå - År",
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.featuredPlan,
  "Populær",
);

const locales = ["en", "no", "sv", "da", "pl", "uk", "es"] as const;
for (const locale of locales) {
  const catalog = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/customerCatalog.json`), "utf8"),
  ).customerCatalog;
  assert.equal(typeof catalog.productInfo, "string");
  assert.ok(catalog.productInfo.length > 2);
  assert.equal(catalog.salesPartnerTitle, "Sales Partner");
  assert.doesNotMatch(catalog.salesPartnerDescription, /Sell Aipify|Selg Aipify/i);
  if (locale !== "en") {
    assert.doesNotMatch(catalog.salesPartnerDescription, /follow-up/i);
  }
  assert.ok(catalog.salesPartnerDescription.length > 8);
  assert.ok(String(catalog.salesPartnerBenefit1).length > 2);
  assert.ok(String(catalog.salesPartnerBenefit2).length > 2);
  assert.ok(String(catalog.salesPartnerBenefit3).length > 2);
  assert.ok(String(catalog.kompisWebBenefit1).length > 2);
  assert.ok(String(catalog.kompisBedriftBenefit1).length > 2);
  assert.ok(String(catalog.designPackBenefit1).length > 2);
  assert.ok(String(catalog.seeDesignPack).length > 2);
}

assert.match(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerDescription,
  /selgernettverk/i,
);
assert.match(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/pl/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerDescription,
  /dalszą obsługę sprzedaży/i,
);
assert.equal(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.stateLifetime,
  "Livstidslisens",
);
assert.doesNotMatch(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerBenefit1,
  /\d/,
);
assert.doesNotMatch(
  JSON.parse(
    readFileSync(join(process.cwd(), "locales/en/customer-app/customerCatalog.json"), "utf8"),
  ).customerCatalog.salesPartnerBenefit1,
  /\d/,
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
        image_path: "/brand/kompis-web-product-visual.svg",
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
assert.equal(web?.imagePath, "/brand/kompis-web-product-visual.svg");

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
