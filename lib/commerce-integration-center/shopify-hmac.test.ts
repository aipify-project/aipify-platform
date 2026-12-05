import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  verifyShopifyOAuthCallbackHmac,
  verifyShopifyWebhookHmacBase64,
} from "./shopify-hmac";

const secret = "shpss_test_secret";

{
  const params = new URLSearchParams({
    code: "abc",
    shop: "example.myshopify.com",
    state: "nonce",
    timestamp: "1700000000",
  });
  const message = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("&");
  const hmac = createHmac("sha256", secret).update(message).digest("hex");
  params.set("hmac", hmac);
  assert.equal(
    verifyShopifyOAuthCallbackHmac({ searchParams: params, clientSecret: secret }),
    true,
  );
  params.set("hmac", "deadbeef");
  assert.equal(
    verifyShopifyOAuthCallbackHmac({ searchParams: params, clientSecret: secret }),
    false,
  );
}

{
  const rawBody = JSON.stringify({ shop_id: 1, shop_domain: "example.myshopify.com" });
  const hmac = createHmac("sha256", secret).update(rawBody).digest("base64");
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
      hmacHeader: "invalid",
    }),
    false,
  );
}

console.log("shopify-hmac.test.ts: ok");
