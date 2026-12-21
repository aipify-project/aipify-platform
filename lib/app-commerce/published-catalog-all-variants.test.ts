import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildAppCommerceCatalog } from "./published-catalog";

const sql = readFileSync(
  "docs/platform/sql-candidates/app_commerce_published_catalog_all_variants_v7.sql",
  "utf8",
);
assert.match(sql, /APPLY_BLOCKED/);
assert.match(sql, /'prices', x.prices/);
assert.doesNotMatch(sql, /set purchasable\s*=\s*true/i);
assert.doesNotMatch(sql, /AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED/);

const catalog = buildAppCommerceCatalog({
  coreCatalog: {
    products: [
      {
        product_key: "kompis_web",
        published: true,
        purchasable: true,
        prices: [
          {
            offer_id: "kompis_web_standard_month_nok",
            price_status: "published",
            amount: 599,
            currency: "NOK",
            interval: "month",
            stripe_price_id: "price_live_example",
          },
          {
            offer_id: "kompis_web_pro_month_nok",
            price_status: "published",
            amount: 1199,
            currency: "NOK",
            interval: "month",
            stripe_price_id: "price_live_example_pro",
          },
        ],
      },
    ],
  },
  env: { VERCEL_ENV: "production" },
});
assert.equal(catalog.products[0]?.prices.length, 2);
assert.equal(catalog.checkoutEnabled, false);

console.log("published-catalog-all-variants.test.ts: ok");
