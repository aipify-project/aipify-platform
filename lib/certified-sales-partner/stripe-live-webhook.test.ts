import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildCspLiveCommissionEventId,
  isCspStripeLiveWiringEnabled,
  normalizeCspCommissionProductKey,
  readCspStripeObjectMetadata,
  resolveCspLiveBillingInterval,
} from "./stripe-live-webhook";

assert.equal(isCspStripeLiveWiringEnabled({}), false);
assert.equal(isCspStripeLiveWiringEnabled({ AIPIFY_CSP_STRIPE_LIVE_WIRING: "1" }), true);
assert.equal(normalizeCspCommissionProductKey("website_kompis"), "kompis_web");
assert.equal(normalizeCspCommissionProductKey("sales_partner"), "sales_partner_commercial");
assert.equal(resolveCspLiveBillingInterval({ billing_interval: "annual" }), "annual");
assert.equal(resolveCspLiveBillingInterval({ csp_billing_interval: "monthly" }), "monthly");

assert.deepEqual(
  readCspStripeObjectMetadata({
    metadata: {},
    subscription_details: {
      metadata: {
        csp_customer_org_id: "00000000-0000-4000-8000-000000000099",
        product_key: "kompis_web",
      },
    },
  }),
  {
    csp_customer_org_id: "00000000-0000-4000-8000-000000000099",
    product_key: "kompis_web",
  },
);

assert.equal(
  buildCspLiveCommissionEventId({
    eventType: "invoice.paid",
    object: { id: "in_123" },
    fallbackEventId: "evt_1",
  }),
  "csp:invoice:in_123",
);
assert.equal(
  buildCspLiveCommissionEventId({
    eventType: "invoice.payment_succeeded",
    object: { id: "in_123" },
    fallbackEventId: "evt_2",
  }),
  "csp:invoice:in_123",
);

const root = process.cwd();
const webhookRoute = readFileSync(join(root, "app/api/webhooks/stripe/route.ts"), "utf8");
const webhookHelper = readFileSync(
  join(root, "lib/certified-sales-partner/stripe-live-webhook.ts"),
  "utf8",
);

assert.match(webhookRoute, /authorizeStripeWebhook/);
assert.match(webhookRoute, /maybeApplyCspPaidPeriodFromAuthorizedStripeLive/);
assert.ok(
  webhookRoute.lastIndexOf("authorizeStripeWebhook") <
    webhookRoute.lastIndexOf("maybeApplyCspPaidPeriodFromAuthorizedStripeLive"),
);
assert.match(webhookHelper, /AIPIFY_CSP_STRIPE_LIVE_WIRING/);
assert.match(webhookHelper, /csp_apply_paid_period_event/);
assert.match(webhookHelper, /paid_periods_count/);
assert.doesNotMatch(webhookHelper, /metaString\(meta,\s*\[[^\]]*partner_id/);

console.log("stripe-live-webhook.test.ts: ok");
