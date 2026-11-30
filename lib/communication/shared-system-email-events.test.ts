import assert from "node:assert/strict";
import { SELLER_COMM_EMAIL_EVENTS } from "../seller-communication/shared-email-events";
import {
  SHARED_SYSTEM_EMAIL_EVENTS,
  SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED,
  assertSharedSystemEmailNotSent,
  isSharedSystemEmailEvent,
  prepareSharedSystemEmailEvent,
} from "./shared-system-email-events";

assert.deepEqual([...SHARED_SYSTEM_EMAIL_EVENTS], [
  "support_public_reply",
  "support_customer_reply",
  "support_new_request",
  "seller_message_received",
  "seller_announcement_published",
  "feedback_admin_reply",
]);
// Seller keys must agree with the existing seller module.
for (const key of SELLER_COMM_EMAIL_EVENTS) {
  assert.ok(isSharedSystemEmailEvent(key), `seller key ${key} present in shared set`);
}
assert.equal(isSharedSystemEmailEvent("nope"), false);
assert.equal(SHARED_SYSTEM_EMAIL_TRANSPORT_ALLOWED, true);
assertSharedSystemEmailNotSent(); // provider send still disarmed

for (const event of SHARED_SYSTEM_EMAIL_EVENTS) {
  const draft = prepareSharedSystemEmailEvent({
    event,
    locale: "pl",
    tenantBrandKey: "  ",
    recipientRef: " ref-1 ",
    correlationId: "corr-1",
  });
  assert.equal(draft.deliveryAllowed, false);
  assert.equal(draft.tenantBrandKey, "tenant");
  assert.equal(draft.recipientRef, "ref-1");
  assert.equal(draft.tracking.footerPath, "/product-of-aipify");
  assert.equal(draft.tracking.recruitTrackPath, "/r/email-salepartner");
  assert.deepEqual(draft.tracking.utm, {
    utm_source: "aipify_product",
    utm_medium: "email",
    utm_campaign: "product_of_aipify",
    utm_content: event,
  });
  assert.equal(draft.idempotencyKey, `shared-system-email:${event}:corr-1:ref-1`);
  assert.equal(draft.footerEligibility.marketingEligible, false);
  // No PII in UTM: fixed attribution + event key only.
  assert.deepEqual(Object.keys(draft.tracking.utm), [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
  ]);
  assert.doesNotMatch(JSON.stringify(draft.tracking), /@|ref-1|corr-1/);
}

const sellerMarketing = prepareSharedSystemEmailEvent({
  event: "seller_message_received",
  locale: "en",
  tenantBrandKey: "tenant",
  recipientRef: "opaque",
  correlationId: "c2",
  marketingPermission: true,
});
assert.equal(sellerMarketing.footerEligibility.marketingEligible, true);

const supportNeutral = prepareSharedSystemEmailEvent({
  event: "support_public_reply",
  locale: "en",
  tenantBrandKey: "tenant",
  recipientRef: "opaque",
  correlationId: "c3",
  marketingPermission: true,
});
assert.equal(supportNeutral.footerEligibility.marketingEligible, false);
assert.equal(supportNeutral.footerEligibility.exclusionReason, "transactional_required");

console.log("shared-system-email-events.test.ts: ok");
