import assert from "node:assert/strict";
import {
  prepareCustomerLifecycleIntent,
  prepareSellerLifecycleIntent,
} from "./lifecycle-intent";

function isIntent<T extends { plane: string }>(
  value: T | { ok: false; reason: string },
): value is T {
  return !("ok" in value);
}

const welcome = prepareCustomerLifecycleIntent({
  coreEvent: "welcome_onboarding",
  paymentVerified: false,
  correlationId: "corr_1",
  recipientRef: "user_opaque_1",
  locale: "no",
});
assert.equal(isIntent(welcome), true);
if (isIntent(welcome)) {
  assert.equal(welcome.state, "prepared");
  assert.equal(welcome.transportAllowed, false);
  assert.equal(welcome.event, "welcome_onboarding");
}

const stripeBlocked = prepareCustomerLifecycleIntent({
  coreEvent: "product_purchased",
  paymentVerified: true,
  correlationId: "corr_2",
  recipientRef: "user_opaque_2",
  locale: "en",
});
assert.equal(isIntent(stripeBlocked), true);
if (isIntent(stripeBlocked)) {
  assert.equal(stripeBlocked.state, "rejected");
  assert.equal(stripeBlocked.reason, "stripe_owns_receipt_do_not_duplicate");
}

const badRecipient = prepareCustomerLifecycleIntent({
  coreEvent: "welcome_onboarding",
  paymentVerified: false,
  correlationId: "corr_3",
  recipientRef: "person@example.com",
  locale: "en",
});
assert.equal(isIntent(badRecipient), false);

const seller = prepareSellerLifecycleIntent({
  coreEvent: "seller_approved",
  locale: "en",
  tenantBrandKey: "merchant_brand_x",
  recipientRef: "seller_ref_9",
  correlationId: "app_9",
});
assert.equal(isIntent(seller), true);
if (isIntent(seller)) {
  assert.equal(seller.state, "prepared");
  assert.equal(seller.transportAllowed, false);
}

console.log("lifecycle-intent.test.ts: ok");
