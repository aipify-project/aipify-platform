import assert from "node:assert/strict";
import {
  CANONICAL_STRIPE_WEBHOOK_URL,
  LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL,
  LEGACY_STRIPE_WEBHOOK_URL,
  buildStripeWebhookHealthView,
  classifyStripeWebhookUrl,
} from "./stripe-webhook-health";

assert.equal(classifyStripeWebhookUrl(CANONICAL_STRIPE_WEBHOOK_URL), "canonical");
assert.equal(classifyStripeWebhookUrl(LEGACY_STRIPE_WEBHOOK_URL), "legacy");
assert.equal(classifyStripeWebhookUrl(LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL), "legacy_tech");
assert.equal(classifyStripeWebhookUrl(""), "missing");

const legacyTech = buildStripeWebhookHealthView({
  configuredUrl: LEGACY_AIPIFY_TECH_STRIPE_WEBHOOK_URL,
});
assert.equal(legacyTech.status, "degraded");
assert.equal(legacyTech.detailKey, "legacyEndpoint");
assert.equal(legacyTech.endpointClass, "legacy_tech");

const legacy = buildStripeWebhookHealthView({ configuredUrl: LEGACY_STRIPE_WEBHOOK_URL });
assert.equal(legacy.status, "degraded");
assert.equal(legacy.detailKey, "legacyEndpoint");

const unknown = buildStripeWebhookHealthView({});
assert.equal(unknown.status, "pending");
assert.equal(unknown.detailKey, "fulfillmentUnknown");

const configuredOnly = buildStripeWebhookHealthView({
  fulfillment: {
    apiConnected: true,
    destinationConfigured: true,
    webhookReceivedAt: null,
    signedDeliveryVerifiedAt: null,
    verifiedProcessingAt: null,
    fulfillmentOkAt: null,
    emailTransportEnabled: false,
  },
});
assert.equal(configuredOnly.status, "pending");
assert.equal(configuredOnly.detailKey, "configuredNoSignedEvidence");
assert.notEqual(configuredOnly.status, "operational");

const verified = buildStripeWebhookHealthView({
  fulfillment: {
    apiConnected: true,
    destinationConfigured: true,
    webhookReceivedAt: "2026-11-29T10:00:00.000Z",
    signedDeliveryVerifiedAt: "2026-11-29T10:01:00.000Z",
    verifiedProcessingAt: "2026-11-29T10:01:00.000Z",
    fulfillmentOkAt: "2026-11-29T18:00:00.000Z",
    emailTransportEnabled: false,
  },
  now: new Date("2026-11-29T19:00:00.000Z"),
});
assert.equal(verified.status, "operational");
assert.equal(verified.detailKey, "fulfillmentVerified");

console.log("stripe-webhook-health.test.ts: ok");
