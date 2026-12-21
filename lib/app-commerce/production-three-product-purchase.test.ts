import assert from "node:assert/strict";
import test from "node:test";
import { createAppCommerceCheckout } from "./create-commerce-checkout";
import {
  isProductionThreeProductPurchaseKey,
  listProductionThreeProductLiveBindings,
  productionPurchaseFamilyForProductKey,
  resolveProductionThreeProductLiveBinding,
} from "./production-three-product-purchase";
import { buildAppCommerceCatalog } from "./published-catalog";
import { SALES_PARTNER_STARTER_LIVE_BINDING } from "./stripe-retrieve";

test("maps the three V7 families and rejects later products and add-ons", () => {
  assert.equal(productionPurchaseFamilyForProductKey("website_kompis"), "kompis_web");
  assert.equal(productionPurchaseFamilyForProductKey("kompis_bedrift"), "kompis_bedrift");
  assert.equal(productionPurchaseFamilyForProductKey("sales_partner_commercial"), "sales_partner");
  assert.equal(isProductionThreeProductPurchaseKey("design_pack"), false);
  assert.equal(isProductionThreeProductPurchaseKey("aipify_booking"), false);
  assert.equal(isProductionThreeProductPurchaseKey("kompis_web_extra_standard"), false);
  assert.equal(isProductionThreeProductPurchaseKey("kompis_bedrift_extra_employee"), false);
});

test("LIVE bindings cover configured three-product variants and exclude add-ons", () => {
  const rows = listProductionThreeProductLiveBindings();
  assert.ok(rows.some((row) => row.manifestKey === "sales_partner_starter_month"));
  assert.ok(rows.some((row) => row.manifestKey === "buddy_web_standard_month"));
  assert.ok(rows.some((row) => row.manifestKey === "buddy_business_enterprise_year"));
  assert.equal(
    rows.some((row) => row.manifestKey.includes("extra")),
    false,
  );
  assert.equal(
    rows.some((row) => row.manifestKey.startsWith("design_pack")),
    false,
  );
});

test("resolves Starter LIVE binding from published major amount", () => {
  const row = resolveProductionThreeProductLiveBinding({
    productKey: "sales_partner_commercial",
    stripePriceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
    amountMajor: 499,
    currency: "NOK",
    interval: "month",
  });
  assert.equal(row?.manifestKey, "sales_partner_starter_month");
  assert.equal(
    resolveProductionThreeProductLiveBinding({
      productKey: "sales_partner_commercial",
      stripePriceId: SALES_PARTNER_STARTER_LIVE_BINDING.stripePriceId,
      amountMajor: 498,
      currency: "NOK",
      interval: "month",
    }),
    null,
  );
});

const productionEnv = {
  VERCEL_ENV: "production",
  AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED: "1",
  STRIPE_SECRET_KEY: "rk_live_x",
  AIPIFY_COMMERCE_PURCHASE_ALLOWED_ORGANIZATION_ID: "00000000-0000-4000-8000-000000000099",
};

test("Production checkout stays closed without the owner checkout flag", async () => {
  const catalog = buildAppCommerceCatalog({
    billing: {
      catalog_products: [
        {
          product_key: "kompis_web",
          published: true,
          purchasable: true,
          monthly: {
            offer_id: "kompis_web_standard_month_nok",
            price_status: "published",
            amount: 599,
            currency: "NOK",
            interval: "month",
            stripe_price_id: "price_1UkRdTJYPkrdM68Vbo2GsD5n",
          },
        },
      ],
    },
    env: { VERCEL_ENV: "production" },
  });
  const result = await createAppCommerceCheckout({
    catalog,
    offerId: "kompis_web_standard_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: { VERCEL_ENV: "production", STRIPE_SECRET_KEY: "rk_live_x" },
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, "checkout_closed");
});

test("Production checkout still rejects products outside the three V7 families", async () => {
  const catalog = buildAppCommerceCatalog({
    billing: {
      catalog_products: [
        {
          product_key: "design_pack",
          published: true,
          purchasable: true,
          prices: [
            {
              offer_id: "design_pack_one_time_nok",
              price_status: "published",
              amount: 499,
              currency: "NOK",
              interval: "one_time",
              stripe_price_id: "price_1UkRu5JYPkrdM68VKnLrnxNj",
            },
          ],
        },
      ],
    },
    env: productionEnv,
  });
  const result = await createAppCommerceCheckout({
    catalog,
    offerId: "design_pack_one_time_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: productionEnv,
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.error === "offer_not_purchasable");
  }
});

test("Production Kompis Web checkout requires a matching LIVE manifest price", async () => {
  const catalog = buildAppCommerceCatalog({
    billing: {
      catalog_products: [
        {
          product_key: "kompis_web",
          published: true,
          purchasable: true,
          monthly: {
            offer_id: "kompis_web_standard_month_nok",
            price_status: "published",
            amount: 599,
            currency: "NOK",
            interval: "month",
            stripe_price_id: "price_unbound_test",
          },
        },
      ],
    },
    env: productionEnv,
  });
  const result = await createAppCommerceCheckout({
    catalog,
    offerId: "kompis_web_standard_month_nok",
    customerId: "00000000-0000-4000-8000-000000000001",
    organizationId: "00000000-0000-4000-8000-000000000099",
    successUrl: "https://example.com/ok",
    cancelUrl: "https://example.com/cancel",
    env: productionEnv,
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, "stripe_live_proof_failed");
});
