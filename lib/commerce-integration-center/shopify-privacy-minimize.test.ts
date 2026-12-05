import assert from "node:assert/strict";
import {
  assertNoForbiddenShopifyCustomerFields,
  extractShopifyAttributionOrderSlice,
  redactShopifyCompliancePayloadForAudit,
} from "./shopify-privacy-minimize";

{
  const ok = assertNoForbiddenShopifyCustomerFields({
    id: 1,
    financial_status: "paid",
    currency: "NOK",
  });
  assert.equal(ok.ok, true);
  const bad = assertNoForbiddenShopifyCustomerFields({
    id: 1,
    email: "person@example.com",
  });
  assert.equal(bad.ok, false);
}

{
  const slice = extractShopifyAttributionOrderSlice({
    id: 42,
    financial_status: "paid",
    currency: "NOK",
    total_price: "100.00",
    email: "must-not-appear@example.com",
    customer: { email: "must-not-appear@example.com" },
    line_items: [{ id: 9, variant_id: 8, product_id: 7, quantity: 2 }],
    created_at: "2026-12-05T00:00:00Z",
  });
  assert.ok(!("error" in slice));
  if (!("error" in slice)) {
    assert.equal(slice.externalOrderId, "42");
    assert.equal(slice.paidCaptured, true);
    assert.equal(slice.lineItems[0]?.quantity, 2);
    assert.equal(JSON.stringify(slice).includes("@"), false);
  }
}

{
  const redacted = redactShopifyCompliancePayloadForAudit("customers/data_request", {
    shop_id: 1,
    shop_domain: "example.myshopify.com",
    customer: { id: 9, email: "hide@example.com", phone: "555" },
    orders_requested: [1, 2],
    data_request: { id: 3 },
  });
  assert.equal(redacted.customer_id, 9);
  assert.equal(JSON.stringify(redacted).includes("@"), false);
  assert.equal(JSON.stringify(redacted).includes("555"), false);
}

console.log("shopify-privacy-minimize.test.ts: ok");
