import assert from "node:assert/strict";
import {
  parseShopifyOAuthPending,
  serializeShopifyOAuthPending,
} from "@/lib/commerce-integration-center/shopify-oauth-pending";

console.log("shopify-oauth-pending.test.ts");

const payload = {
  shop: "aipify-demo-store.myshopify.com",
  encrypted_ciphertext: "sealed.v1.ciphertext",
  token_fingerprint: "fp_token",
  encryption_key_fingerprint: "fp_key",
  envelope_version: 1,
  scope: "read_products,read_orders,read_inventory",
  expiring_offline: false,
  created_at: Date.now(),
};

const raw = serializeShopifyOAuthPending(payload);
const parsed = parseShopifyOAuthPending(raw);
assert.ok(parsed);
assert.equal(parsed.shop, payload.shop);
assert.equal(parsed.token_fingerprint, payload.token_fingerprint);
assert.equal(parseShopifyOAuthPending("not-json"), null);
assert.equal(parseShopifyOAuthPending(""), null);

const expired = serializeShopifyOAuthPending({
  ...payload,
  created_at: Date.now() - 901_000,
});
assert.equal(parseShopifyOAuthPending(expired), null);

console.log("shopify-oauth-pending.test.ts: all assertions passed");
