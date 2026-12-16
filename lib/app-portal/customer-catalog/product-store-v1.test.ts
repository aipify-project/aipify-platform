import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildAppCommerceCatalog, toBillingCatalogPayload } from "@/lib/app-commerce/published-catalog";
import { buildCustomerCatalog, selectCatalogProducts, type CatalogProduct } from "./model";
import { catalogHref, formatCatalogPrice, getStoreProductTab } from "./presentation";
import { resolveAppStoreHeroSrc } from "./brand-assets";
import { buildCustomerCatalogLabels } from "./labels";
import { LOCALES } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { applyApprovedStorePresentation } from "./approved-presentation";
import type { UnifiedCatalogProduct } from "@/lib/product-catalog/types";

const access = {
  webKind: "known_plan",
  webPlan: "free",
  bedrift: "unknown",
  salesPartnerCommercial: "not_licensed",
} as const;

test("every unambiguous published offer survives the commerce bridge", () => {
  // Offer amounts must match sealed LIVE matrix to bind offerId onto display rows.
  const catalog = buildAppCommerceCatalog({
    coreCatalog: { products: [{
      product_key: "sales_partner", published: true, prices: [
        { amount: 499, currency: "NOK", interval: "month", vat_label: "exclusive", offer_id: "test-starter", variant_key: "starter", price_status: "published" },
        { amount: 1499, currency: "NOK", interval: "month", vat_label: "exclusive", offer_id: "test-business", variant_key: "business", price_status: "published" },
        { amount: 299.5, currency: "NOK", interval: "month", vat_label: "exclusive", offer_id: "draft", variant_key: "draft", price_status: "draft" },
        { amount: 299.5, currency: "NOK", interval: "month", vat_label: "exclusive", offer_id: "unverified", variant_key: "unverified" },
      ],
    }] },
  });
  const view = buildCustomerCatalog({ access, billing: toBillingCatalogPayload(catalog), billingUnavailable: false });
  const sales = view.products.find((row) => row.id === "sales_partner")!;
  const bound = sales.prices.filter((price) => price.offerId);
  assert.deepEqual(
    bound.map((price) => [price.offerId, price.variantKey, price.amount, price.tax]),
    [
      ["test-starter", "starter", 499, "exclusive"],
      ["test-business", "business", 1499, "exclusive"],
    ],
  );
  assert.ok(sales.prices.every((price) => price.amount !== 299.5), "non-sealed Core amounts stay out of Fra matrix");
  assert.equal(sales.checkoutEnabled, false);
  assert.deepEqual(selectCatalogProducts(view, "mine").map((product) => product.id), ["website_kompis"]);
});

test("design pack stays purchase-gated even when a published Core offer exists", () => {
  const catalog = buildAppCommerceCatalog({
    coreCatalog: {
      products: [{
        product_key: "design_pack",
        published: true,
        prices: [{
          amount: 499,
          currency: "NOK",
          interval: "one_time",
          vat_label: "exclusive",
          offer_id: "design-pack-offer",
          variant_key: "default",
          price_status: "published",
        }],
      }],
    },
  });
  const view = buildCustomerCatalog({
    access,
    billing: toBillingCatalogPayload(catalog),
    billingUnavailable: false,
    designPackEntitledInstallIds: [],
    commerceCheckoutEnabled: true,
  });
  const designPack = view.products.find((row) => row.id === "design_pack")!;
  assert.equal(designPack.checkoutEnabled, false);
  assert.equal(designPack.state, "not_licensed");
  assert.ok(designPack.prices.some((price) => price.offerId === "design-pack-offer"));
});

test("approved presentation joins only explicit offer variants and never passes editorial amounts", () => {
  const product: CatalogProduct = {
    id: "sales_partner",
    categoryId: "sales_growth",
    titleKey: "salesPartner",
    title: null,
    descriptionKey: "salesPartner",
    description: null,
    imagePath: null,
    state: "not_licensed",
    lifetime: false,
    features: [],
    dependsOnProductKeys: [],
    openHref: null,
    checkoutEnabled: false,
    prices: [
      { amount: 499, currency: "NOK", interval: "month", offerId: "sales_partner_commercial_starter_month_nok" },
      { amount: 299.5, currency: "NOK", interval: "month", variantKey: "business", offerId: "fixture-offer" },
    ],
  };
  const canonical = {
    productKey: "sales_partner_commercial",
    app: { source: "core", visibleInStore: true },
    variants: [
      { variantKey: "starter", active: true, customerLabel: "Starter", quotaValue: null, monthlyPrice: { amountMajor: 999 } },
      { variantKey: "business", active: true, customerLabel: "Business", quotaValue: null, monthlyPrice: { amountMajor: 999 } },
    ],
  } as UnifiedCatalogProduct;
  const result = applyApprovedStorePresentation(product, [canonical], "no");
  // Sealed LIVE matrix is display authority — editorial 299.5 never becomes a plan amount.
  assert.ok((result.plans?.length ?? 0) >= 5);
  assert.deepEqual(
    result.plans?.filter((plan) => !plan.id.endsWith("_quote")).map((plan) => [
      plan.id,
      plan.prices.map((price) => price.amount),
    ]),
    [
      ["sales_partner_starter", [499, 5389]],
      ["sales_partner_business", [1499, 16189]],
      ["sales_partner_professional", [2499, 26989]],
      ["sales_partner_enterprise", [4999, 53989]],
    ],
  );
  assert.ok(!JSON.stringify(result.plans).includes("fixture-offer"));
  assert.ok(!JSON.stringify(result.prices).includes("299.5"));
  const fallback = applyApprovedStorePresentation(product, [{ ...canonical, app: { ...canonical.app, source: "registry_fallback" } }], "no");
  assert.ok((fallback.plans?.length ?? 0) >= 5);
});

test("detail routes, media and currency keep predictable boundaries", () => {
  assert.equal(catalogHref({ category: "mine", product: "design_pack", tab: "pricing" }),
    "/app/explore?category=mine&product=design_pack&tab=pricing");
  assert.equal(getStoreProductTab(["pricing"]), "overview");
  assert.equal(getStoreProductTab("faq"), "faq");
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "design_pack", imagePath: null }),
    "/brand/design-pack-product-visual.svg",
  );
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "sales_partner", imagePath: null }),
    "/brand/sales-partner-product-visual.svg",
  );
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "aipify_booking", imagePath: null }),
    "/brand/aipify-booking-product-visual.svg",
  );
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "aipify_storage", imagePath: null }),
    "/brand/aipify-storage-product-visual.svg",
  );
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "faq_space_pack", imagePath: null }),
    "/brand/faq-space-pack-product-visual.svg",
  );
  assert.equal(
    resolveAppStoreHeroSrc({ productId: "extra_employee", imagePath: null }),
    "/brand/extra-employee-product-visual.svg",
  );
  assert.equal(resolveAppStoreHeroSrc({ productId: "constructor", imagePath: "/brand/../private.png" }), null);
  assert.match(formatCatalogPrice(299.5, "NOK", "no") ?? "", /299,50/);
  assert.equal(formatCatalogPrice(-5, "NOK", "no"), null);
});

test("Product Store labels exist in all active locales", () => {
  for (const locale of LOCALES) {
    const dictionary = JSON.parse(readFileSync(`locales/${locale}/customer-app/customerCatalog.json`, "utf8"));
    const t = createTranslator({ customerApp: dictionary });
    const labels = buildCustomerCatalogLabels(t);
    for (const key of ["mine", "faq", "capacityUsed", "quotaTotal", "quotaMonthly", "backToStore",
      "currentPlan", "taxInclusive", "contactSupport", "retry", "askKompis", "priceFrom",
      "faqIntro", "integrationsBody", "securityBody", "orderNow", "orderNowYear", "orderNowMonth",
      "packageColumn", "capacityColumn", "priceColumn", "annualSavingsColumn", "orderTotal",
      "featuredPlan", "quotePlan", "quotePrice", "contactUsCta", "salesPartnerBenefit9",
      "kompisWebBenefit4", "aipifyBookingBenefit4", "seeProductAndPrices",
      "gettingStartedHeading", "quantityLabel", "quantitySubtotal"] as const) {
      assert.ok(dictionary.customerCatalog[key]?.trim(), `${locale}/${key}`);
      if (key in labels) {
        assert.equal(
          labels[key as keyof typeof labels],
          dictionary.customerCatalog[key],
          `${locale}/${key}`,
        );
      }
    }
    assert.ok(labels.kompisWebBenefits.length >= 6, `${locale} kompisWebBenefits`);
    assert.ok(labels.aipifyBookingBenefits.length >= 6, `${locale} aipifyBookingBenefits`);
  }
});
