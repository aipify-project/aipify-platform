import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getAppPortalActiveNavId } from "@/lib/app-portal/nav-config";
import type { KompisProductAccessRead } from "@/lib/commercial-packages/portfolio-presentation";
import {
  buildCustomerCatalog,
  catalogHasBothIntervals,
  selectCatalogProducts,
} from "./model";

const access: KompisProductAccessRead = {
  webKind: "known_plan",
  webPlan: "free",
  bedrift: "not_licensed",
  salesPartnerCommercial: "not_licensed",
};

const catalog = buildCustomerCatalog({
  billing: {
    current_package: { package_name: "Aipify Starter", package_key: "starter" },
    upgrade_options: [{ package_key: "professional", package_name: "Professional", monthly_price: 3990 }],
    catalog_products: [
      {
        id: "aipify_voice",
        category: "voice",
        category_label: "Aipify Voice",
        name: "Voice to Invoice",
        published: true,
        availability: "coming_later",
        price_status: "planned",
        amount: 99,
        currency: "NOK",
        interval: "month",
      },
      {
        id: "storage_plus",
        category: "addons",
        name: "Knowledge Storage+",
        published: true,
        price_status: "published",
        monthly: { price_status: "published", amount: 99, currency: "NOK" },
        annual: { price_status: "published", amount: 990, currency: "NOK" },
        checkout_enabled: true,
        stripe_price_id: "price_test",
        features: ["5 000 extra entries", "storage_plus_key"],
        depends_on: ["website_kompis"],
      },
      {
        id: "growth_partner_pack",
        category: "sales_growth",
        name: "Growth Partner toolkit",
        published: true,
        price_status: "published",
        monthly: {
          offer_id: "offer_gp_month",
          price_status: "published",
          amount: 199,
          currency: "NOK",
        },
      },
    ],
  },
  access,
  billingUnavailable: false,
});

assert.equal(catalog.products.find((product) => product.id === "website_kompis")?.state, "active");
// Sealed LIVE manifest fills display prices when Platform offers omit them (no offerId).
assert.ok((catalog.products.find((product) => product.id === "website_kompis")?.prices.length ?? 0) > 0);
assert.equal(catalog.products.find((product) => product.id === "kompis_bedrift")?.openHref, null);
const designPack = catalog.products.find((product) => product.id === "design_pack");
assert.equal(designPack?.titleKey, "designPack");
assert.equal(designPack?.state, "not_licensed");
assert.equal(designPack?.checkoutEnabled, false);
assert.ok((designPack?.prices.length ?? 0) > 0);
assert.deepEqual(designPack?.dependsOnProductKeys, ["kompis_web"]);
assert.ok(catalog.products.some((product) => product.id === "aipify_booking"));
assert.ok(catalog.products.some((product) => product.id === "aipify_rental"));
assert.equal(catalog.products.some((product) => product.id === "professional"), false);
assert.equal(catalog.products.some((product) => product.title === "Voice to Invoice"), true);
const voice = catalog.products.find((product) => product.id === "aipify_voice");
assert.equal(voice?.state, "not_licensed");
assert.equal(voice?.prices.length, 0);
assert.equal(voice?.checkoutEnabled, false);
const storage = catalog.products.find((product) => product.id === "storage_plus");
assert.equal(storage?.prices.length, 2);
assert.equal(storage?.checkoutEnabled, false);
assert.deepEqual(storage?.features, ["5 000 extra entries"]);
assert.equal(catalog.categories.some((category) => category.id === "voice"), true);
assert.equal(catalog.categories.some((category) => category.id === "addons"), true);
assert.equal(catalog.categories.some((category) => category.id === "sales_growth"), true);
assert.equal(catalog.categories[0]?.id, "all");
assert.deepEqual(
  catalog.products.find((product) => product.id === "storage_plus")?.dependsOnProductKeys,
  ["website_kompis"]
);
// design_pack + fixture storage_plus + sealed storage/faq/product/domain/employee packs
assert.ok(selectCatalogProducts(catalog, "addons").length >= 6);
assert.equal(catalogHasBothIntervals(selectCatalogProducts(catalog, "addons")), true);
assert.equal(selectCatalogProducts(catalog, "missing").length, catalog.products.length);

const enCatalog = JSON.parse(
  readFileSync(join(process.cwd(), "locales/en/customer-app/customerCatalog.json"), "utf8")
).customerCatalog;
const noCatalog = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/customerCatalog.json"), "utf8")
).customerCatalog;
assert.equal(enCatalog.kompis, "Buddy");
assert.equal(enCatalog.kompisWebTitle, "Buddy Web");
assert.equal(enCatalog.kompisBedriftTitle, "Buddy Business");
assert.equal(noCatalog.kompis, "Kompis");
assert.equal(noCatalog.kompisWebTitle, "Kompis Web");
assert.equal(noCatalog.kompisBedriftTitle, "Kompis Bedrift");
assert.match(enCatalog.salesGrowth, /Sales/);
assert.match(noCatalog.salesGrowth, /Salg/);
assert.doesNotMatch(enCatalog.kompisWebTitle, /Kompis/);
assert.doesNotMatch(noCatalog.kompisWebTitle, /Buddy/);

const purchasable = buildCustomerCatalog({
  billing: {
    catalog_products: [
      {
        id: "storage_plus",
        category: "addons",
        name: "Knowledge Storage+",
        published: true,
        price_status: "published",
        monthly: {
          offer_id: "offer_storage_month",
          price_status: "published",
          amount: 99,
          currency: "NOK",
        },
      },
    ],
  },
  access: { webKind: "no_module", webPlan: null, bedrift: "not_licensed", salesPartnerCommercial: "not_licensed" },
  billingUnavailable: false,
  commerceCheckoutEnabled: true,
});
assert.equal(purchasable.products.find((product) => product.id === "storage_plus")?.checkoutEnabled, true);
assert.equal(
  purchasable.products.find((product) => product.id === "storage_plus")?.prices[0]?.offerId,
  "offer_storage_month"
);

const unknown = buildCustomerCatalog({
  billing: null,
  access: { webKind: "unavailable", webPlan: null, bedrift: "unknown", salesPartnerCommercial: "not_licensed" },
  billingUnavailable: true,
});
assert.equal(unknown.billingUnavailable, true);
// Sealed display prices remain available even when billing payload is unavailable.
assert.ok(unknown.products.some((product) => product.prices.length > 0));
assert.ok(unknown.products.every((product) => product.checkoutEnabled === false));
assert.equal(unknown.categories.some((category) => category.id === "voice"), false);
assert.equal(unknown.products.find((product) => product.id === "website_kompis")?.openHref, null);

assert.equal(getAppPortalActiveNavId("/app/explore"), "softwareStore");

const page = readFileSync(join(process.cwd(), "app/app/explore/page.tsx"), "utf8");
const view = readFileSync(join(process.cwd(), "components/app/catalog/CustomerProductCatalog.tsx"), "utf8");
const card = readFileSync(join(process.cwd(), "components/app/catalog/AppProductStoreCard.tsx"), "utf8");
const modelSource = readFileSync(join(process.cwd(), "lib/app-portal/customer-catalog/model.ts"), "utf8");
assert.doesNotMatch(page + view, /PUBLIC_PLAN_PRICES|create-checkout-session|trialDays|14-day|599/);
assert.match(page, /getCustomerBillingCenter/);
assert.match(page, /AppLayoutClasses\.pageWidth/);
assert.match(modelSource, /checkoutEnabled: false/);
assert.match(view, /AppProductStoreCard/);
assert.match(page, /ProductStoreDetails/);
assert.match(view, /STORE_CARD_GRID_CLASS/);
assert.match(page, /getStoreProductTab/);
assert.match(card, /data-product-store-card="global-v1"/);
assert.match(card, /STORE_MEDIA_ASPECT_CLASS|aspect-\[2\.15\/1\]/);
assert.match(card, /ProductStoreMedia/);
assert.match(card, /taxExclusive/);
assert.doesNotMatch(card, /labels\.manageProduct/);
assert.match(card, /One primary CTA/);
assert.match(card, /detailsHref/);
assert.match(card, /seeProductAndPrices|selectPlan/);
assert.doesNotMatch(card, /labels\.productInfo/);
const plansSrc = readFileSync(
  join(process.cwd(), "components/app/catalog/ProductStorePlans.tsx"),
  "utf8",
);
assert.match(plansSrc, /purchaseClosed/);
assert.match(plansSrc, /labels\.orderNowMonth/);
assert.match(plansSrc, /labels\.orderNowYear/);
assert.match(plansSrc, /labels\.orderNow/);
assert.match(plansSrc, /billingInterval/);
assert.match(plansSrc, /storePlanGridClass|storePlanColsStyle|compactTable/);
assert.match(plansSrc, /product\.cart/);
assert.match(plansSrc, /stateLifetime/);
assert.doesNotMatch(plansSrc, /if \(product\.lifetime\) return/);
assert.doesNotMatch(view, /AppWorkspaceHero/);
assert.doesNotMatch(view, /appSoftwareDetailHref/);
assert.doesNotMatch(enCatalog.salesPartnerDescription + noCatalog.salesPartnerDescription, /Sell Aipify|Selg Aipify/i);
assert.match(noCatalog.salesPartnerDescription, /selgernettverk/);
assert.equal(typeof noCatalog.productInfo, "string");
assert.equal(typeof noCatalog.salesPartnerBenefit1, "string");
assert.doesNotMatch(noCatalog.salesPartnerBenefit1, /\d/);
assert.ok(noCatalog.salesPartnerBenefit1.length > 2);

const lifetimeCatalog = buildCustomerCatalog({
  billing: null,
  access: {
    webKind: "known_plan",
    webPlan: "pro",
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  license: { planName: "Unonight Lifetime", licenseStatus: "lifetime" },
  billingUnavailable: false,
});
assert.equal(lifetimeCatalog.products.find((product) => product.id === "website_kompis")?.lifetime, true);
assert.equal(lifetimeCatalog.products.find((product) => product.id === "website_kompis")?.state, "active");

const unknownPlanOwned = buildCustomerCatalog({
  billing: null,
  access: {
    webKind: "unknown_plan",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "not_licensed",
  },
  license: { planName: "Lifetime", licenseStatus: "lifetime" },
  billingUnavailable: false,
});
assert.equal(unknownPlanOwned.products.find((product) => product.id === "website_kompis")?.state, "active");
assert.equal(unknownPlanOwned.products.find((product) => product.id === "website_kompis")?.lifetime, true);
assert.equal(
  unknownPlanOwned.products.find((product) => product.id === "website_kompis")?.openHref,
  "/app/website-kompis",
);

const salesPartnerLicensed = buildCustomerCatalog({
  billing: {
    catalog_products: [
      {
        id: "sales_partner_commercial",
        category: "sales_growth",
        name: "Sales Partner",
        published: true,
        price_status: "published",
        monthly: {
          offer_id: "sales_partner_commercial_starter_month_nok",
          price_status: "published",
          amount: 499,
          currency: "NOK",
        },
      },
    ],
  },
  access: {
    webKind: "no_module",
    webPlan: null,
    bedrift: "not_licensed",
    salesPartnerCommercial: "licensed",
  },
  billingUnavailable: false,
  commerceCheckoutEnabled: true,
});
const spCard = salesPartnerLicensed.products.find((product) => product.id === "sales_partner");
assert.equal(spCard?.state, "active");
// Owned + published offers keep checkoutEnabled for higher-plan upgrades; current tier is guard-blocked.
assert.equal(spCard?.checkoutEnabled, true);
assert.equal(spCard?.openHref, "/app/sales-partner");
assert.equal(spCard?.titleKey, "salesPartner");

const installPanel = readFileSync(
  join(process.cwd(), "components/app/platform-install/PlatformInstallDashboardPanel.tsx"),
  "utf8",
);
assert.doesNotMatch(installPanel, /create-checkout-session/);
