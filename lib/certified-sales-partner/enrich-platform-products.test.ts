import assert from "node:assert/strict";
import test from "node:test";
import { mergeOverviewProductsWithCoreEnrichment } from "./enrich-platform-products";

test("enrichment restores publish_app when overview omitted the flag", () => {
  const merged = mergeOverviewProductsWithCoreEnrichment(
    [
      {
        id: "1",
        product_key: "aipify_booking",
        published: false,
      },
    ],
    [
      {
        product_key: "aipify_booking",
        title: null,
        sku: "AIP-BOOKING",
        currency: "NOK",
        fixed_commission_amount: 0,
        published: true,
        publish_app: true,
        publish_sale: false,
        master_active: true,
        product_type: "primary",
        category_id: "booking",
        depends_on_product_keys: [],
        updated_at: "2026-12-16T00:00:00Z",
      },
    ],
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.publish_app, true);
  assert.equal(merged[0]?.publish_sale, false);
  assert.equal(merged[0]?.product_type, "primary");
  assert.equal(merged[0]?.category_id, "booking");
});

test("enrichment appends Core-only rows missing from overview", () => {
  const merged = mergeOverviewProductsWithCoreEnrichment([], [
    {
      product_key: "kompis_web",
      title: null,
      sku: "AIP-KW",
      currency: "NOK",
      fixed_commission_amount: 0,
      published: true,
      publish_app: true,
      publish_sale: false,
      master_active: true,
      product_type: "primary",
      category_id: "kompis",
      depends_on_product_keys: [],
      updated_at: null,
    },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.product_key, "kompis_web");
  assert.equal(merged[0]?.publish_app, true);
});
