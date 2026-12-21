import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { evaluateKompisPaidFulfillmentGate } from "./stripe-kompis-license-webhook";

const TENANT = "11111111-1111-4111-8111-111111111111";

const web = evaluateKompisPaidFulfillmentGate({
  eventType: "checkout.session.completed",
  object: {
    id: "cs_test_web_1",
    payment_status: "paid",
    metadata: {
      product_key: "kompis_web",
      commerce_offer_id: "kompis_web_standard_year_nok",
      aipify_customer_id: TENANT,
      stripe_price_id: "price_live_web_standard_year",
    },
  },
});
assert.equal(web.attempted, true);
assert.equal(web.reason, undefined);
assert.equal(web.productKey, "kompis_web");
assert.equal(web.planOrVariant, "standard");
assert.equal(web.interval, "year");
assert.equal(web.customerId, TENANT);

const bedrift = evaluateKompisPaidFulfillmentGate({
  eventType: "checkout.session.completed",
  object: {
    id: "cs_test_bedrift_1",
    payment_status: "paid",
    metadata: {
      product_key: "kompis_bedrift",
      variant_key: "starter",
      billing_interval: "month",
      aipify_org_id: TENANT,
    },
  },
});
assert.equal(bedrift.attempted, true);
assert.equal(bedrift.planOrVariant, "starter");
assert.equal(bedrift.customerId, TENANT);

assert.equal(
  evaluateKompisPaidFulfillmentGate({
    eventType: "invoice.paid",
    object: { metadata: { product_key: "kompis_web" } },
  }).reason,
  "event_not_checkout_completed",
);
assert.equal(
  evaluateKompisPaidFulfillmentGate({
    eventType: "checkout.session.completed",
    object: {
      payment_status: "unpaid",
      metadata: { product_key: "kompis_web" },
    },
  }).reason,
  "payment_not_paid",
);
assert.equal(
  evaluateKompisPaidFulfillmentGate({
    eventType: "checkout.session.completed",
    object: {
      payment_status: "paid",
      metadata: {
        product_key: "kompis_web",
        commerce_offer_id: "kompis_web_extra_standard_month_nok",
        aipify_customer_id: TENANT,
      },
    },
  }).reason,
  "kompis_plan_unresolved",
);
assert.equal(
  evaluateKompisPaidFulfillmentGate({
    eventType: "checkout.session.completed",
    object: {
      payment_status: "paid",
      metadata: {
        product_key: "sales_partner_commercial",
        commerce_offer_id: "sales_partner_commercial_starter_month_nok",
        aipify_customer_id: TENANT,
      },
    },
  }).reason,
  "not_kompis_paid_product",
);

const route = readFileSync(join(process.cwd(), "app/api/webhooks/stripe/route.ts"), "utf8");
assert.match(route, /maybeActivateKompisLicensesFromAuthorizedStripe/);
assert.ok(
  route.indexOf("authorizeStripeWebhook") <
    route.lastIndexOf("maybeActivateKompisLicensesFromAuthorizedStripe"),
);

const sql = readFileSync(
  join(process.cwd(), "docs/platform/sql-candidates/kompis_paid_license_from_payment_v7.sql"),
  "utf8",
);
assert.match(sql, /APPLY_BLOCKED/);
assert.match(sql, /activate_kompis_web_license_from_payment/);
assert.match(sql, /activate_kompis_bedrift_license_from_payment/);
assert.match(sql, /grant execute on function public\.activate_kompis_web_license_from_payment/);
assert.doesNotMatch(sql, /grant execute on function public\.activate_kompis_web_license_from_payment[\s\S]*to authenticated/);
assert.doesNotMatch(sql, /AIPIFY_APP_COMMERCE_CHECKOUT_ENABLED/);

console.log("stripe-kompis-license-webhook ok");
