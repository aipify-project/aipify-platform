import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyWooCommerceWebhookSignature } from "./woocommerce-webhook";
import { buildCicOperationalEvent } from "./operational-events";

const rawBody = JSON.stringify({ id: 77, status: "processing", currency: "NOK", total: "10.00" });
const secret = "woo-webhook-secret";
const sig = createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");

assert.equal(
  verifyWooCommerceWebhookSignature({
    rawBody,
    secret,
    signatureHeader: sig,
  }),
  true,
);
assert.equal(
  verifyWooCommerceWebhookSignature({
    rawBody,
    secret,
    signatureHeader: "forged",
  }),
  false,
);

const op = buildCicOperationalEvent({
  kind: "invalid_webhook",
  providerId: "woocommerce",
  connectionId: "conn_test",
  reasonCode: "signature_invalid",
});
assert.equal(op.templateKey, "CONNECTION_ACTION_REQUIRED");
assert.equal(op.transportAllowed, false);
assert.equal(op.delivery, "pending_agent3");

console.log("commerce-integration-center woocommerce-webhook: ok");
