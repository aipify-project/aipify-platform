import assert from "node:assert/strict";
import {
  extractStripeHealthCard,
  mapStripeCardToFulfillmentSignal,
  resolveStripeWebhookUrlFromHealth,
} from "./payment-health-to-system-status";
import { CANONICAL_STRIPE_WEBHOOK_URL, LEGACY_STRIPE_WEBHOOK_URL } from "./stripe-webhook-health";
import type { PaymentProviderHealthCenter } from "@/lib/payment-provider-health";

const center: PaymentProviderHealthCenter = {
  principle: "test",
  all_operational: false,
  auto_check_intervals: {},
  providers: [
    {
      provider_key: "stripe",
      name: "Stripe",
      health_status: "warning",
      environment: "live",
      api_connection_status: "connected",
      webhook_status: "not_configured",
      last_successful_transaction_at: null,
      last_synchronization_at: "2026-11-29T10:00:00.000Z",
      failed_events_24h: 0,
      success_rate_30d: 100,
      check_interval_minutes: 5,
      last_health_check_at: "2026-11-29T10:05:00.000Z",
      next_health_check_at: null,
      regions: [],
      capabilities: [],
    },
  ],
  alerts: [],
  audit: [],
};

const card = extractStripeHealthCard(center);
assert.ok(card);
assert.equal(resolveStripeWebhookUrlFromHealth(card), CANONICAL_STRIPE_WEBHOOK_URL);
assert.equal(
  resolveStripeWebhookUrlFromHealth({ ...card!, webhook_status: "legacy api.aipify.ai" }),
  LEGACY_STRIPE_WEBHOOK_URL,
);

const signal = mapStripeCardToFulfillmentSignal(card);
assert.ok(signal);
assert.equal(signal!.apiConnected, true);
assert.equal(signal!.destinationConfigured, true);
assert.equal(signal!.signedDeliveryVerifiedAt, null);
assert.equal(signal!.fulfillmentOkAt, null);
assert.equal(signal!.emailTransportEnabled, false);

const signed = mapStripeCardToFulfillmentSignal({
  ...card!,
  webhook_status: "verified",
  last_successful_transaction_at: "2026-11-29T18:00:00.000Z",
});
assert.ok(signed?.signedDeliveryVerifiedAt);
assert.equal(signed!.fulfillmentOkAt, "2026-11-29T18:00:00.000Z");

console.log("payment-health-to-system-status.test.ts: ok");
