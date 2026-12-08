import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { shopifyAdapter } from "./shopify";
import { verifyShopifyWebhookHmacBase64 } from "../shopify-hmac";

async function main() {
  await assert.rejects(
    () => shopifyAdapter.listProducts({ cursor: null, mode: "live" }),
    /vault_bound_credentials/,
  );

  const health = await shopifyAdapter.health({ mode: "live" });
  assert.equal(health.ok, false);
  assert.equal(health.evidence, "live");

  const rawBody = JSON.stringify({
    id: 99,
    financial_status: "paid",
    currency: "NOK",
    total_price: "50.00",
    created_at: "2026-12-08T12:00:00Z",
  });
  const secret = "shopify-client-secret";
  const hmac = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  assert.equal(
    verifyShopifyWebhookHmacBase64({
      rawBody,
      clientSecret: secret,
      hmacHeader: hmac,
    }),
    true,
  );
  assert.equal(
    verifyShopifyWebhookHmacBase64({
      rawBody,
      clientSecret: secret,
      hmacHeader: "forged",
    }),
    false,
  );

  const normalized = shopifyAdapter.normalizeEvent({ rawBody });
  assert.ok(!("error" in normalized));
  if (!("error" in normalized)) {
    assert.equal(normalized.paidCaptured, true);
    assert.equal(normalized.economicOrderId, "shopify:99");
  }

  console.log("commerce-integration-center shopify-live: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
