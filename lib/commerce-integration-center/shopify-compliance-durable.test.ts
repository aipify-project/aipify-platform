import assert from "node:assert/strict";
import {
  buildShopifyComplianceDurablePlan,
  isShopifyComplianceVaultDeleteAuthorized,
  SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV,
} from "./shopify-compliance-durable";

const prev = process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV];
delete process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV];
assert.equal(isShopifyComplianceVaultDeleteAuthorized(), false);

const dataRequest = buildShopifyComplianceDurablePlan({
  topic: "customers/data_request",
  webhookId: "wh_test_1",
  rawBody: JSON.stringify({
    shop_id: 99,
    shop_domain: "merchant.myshopify.com",
    customer: { id: 7, email: "hidden@example.com" },
    orders_requested: [1, 2],
  }),
  body: {
    shop_id: 99,
    shop_domain: "merchant.myshopify.com",
    customer: { id: 7, email: "hidden@example.com" },
    orders_requested: [1, 2],
  },
});
assert.ok(!("error" in dataRequest));
if (!("error" in dataRequest)) {
  assert.equal(dataRequest.topic, "customers/data_request");
  assert.equal(dataRequest.shop_domain, "merchant.myshopify.com");
  assert.equal(dataRequest.customer_external_id, "7");
  assert.deepEqual(dataRequest.order_ids, [1, 2]);
  assert.ok(dataRequest.actions.includes("export_ids_only"));
  assert.ok(dataRequest.actions.includes("no_email_send"));
}

const shopRedact = buildShopifyComplianceDurablePlan({
  topic: "shop/redact",
  webhookId: "wh_test_2",
  rawBody: JSON.stringify({ shop_id: 1, shop_domain: "merchant.myshopify.com" }),
  body: { shop_id: 1, shop_domain: "merchant.myshopify.com" },
});
assert.ok(!("error" in shopRedact));
if (!("error" in shopRedact)) {
  assert.ok(shopRedact.actions.includes("await_vault_delete_yes"));
}

process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV] = "true";
assert.equal(isShopifyComplianceVaultDeleteAuthorized(), true);
const shopRedactYes = buildShopifyComplianceDurablePlan({
  topic: "shop/redact",
  webhookId: "wh_test_3",
  rawBody: JSON.stringify({ shop_id: 1, shop_domain: "merchant.myshopify.com" }),
  body: { shop_id: 1, shop_domain: "merchant.myshopify.com" },
});
assert.ok(!("error" in shopRedactYes));
if (!("error" in shopRedactYes)) {
  assert.ok(
    shopRedactYes.actions.includes("revoke_shopify_connection_and_vault"),
  );
}

if (prev === undefined) delete process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV];
else process.env[SHOPIFY_COMPLIANCE_VAULT_DELETE_ENV] = prev;

console.log("shopify-compliance-durable.test.ts: ok");
