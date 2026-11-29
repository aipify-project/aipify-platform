import assert from "node:assert/strict";
import { mapStripeEventToPaymentEvent } from "@/lib/billing/stripe-client";
import { buildPaymentWebhookPayload } from "./webhook-customer";
import {
  AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION,
  AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_DESTINATION_ID,
  isSaasStripeApiVersionCompatible,
} from "./saas-stripe-webhook";

assert.equal(mapStripeEventToPaymentEvent("checkout.session.completed"), "payment_succeeded");
assert.equal(mapStripeEventToPaymentEvent("invoice.payment_succeeded"), "payment_succeeded");
assert.equal(mapStripeEventToPaymentEvent("invoice.paid"), "payment_succeeded");
assert.equal(mapStripeEventToPaymentEvent("customer.subscription.updated"), "subscription_updated");
assert.equal(mapStripeEventToPaymentEvent("customer.subscription.deleted"), "subscription_cancelled");
assert.equal(mapStripeEventToPaymentEvent("invoice.payment_failed"), "payment_failed");

const withEvent = buildPaymentWebhookPayload(
  { id: "cs_live_test", object: "checkout.session", metadata: { product_key: "sales_partner_commercial" } },
  { stripeEventId: "evt_1UhA4zJYPkrdM68VOOjFcV3j" },
);
assert.equal(withEvent.provider_event_id, "evt_1UhA4zJYPkrdM68VOOjFcV3j");
assert.equal(withEvent.plan_key, "sales_partner_commercial");

const withoutEvent = buildPaymentWebhookPayload({ id: "cs_live_test", object: "checkout.session" });
assert.equal(withoutEvent.provider_event_id, undefined);

assert.equal(AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_DESTINATION_ID, "we_1UhE4dJYPkrdM68VwTYx8GIB");
assert.equal(isSaasStripeApiVersionCompatible(AIPIFY_SAAS_STRIPE_LIVE_WEBHOOK_API_VERSION), true);
assert.equal(isSaasStripeApiVersionCompatible("2024-11-20.acacia"), true);
assert.equal(isSaasStripeApiVersionCompatible(""), false);

console.log("webhook-event-mapping.test.ts: ok");
