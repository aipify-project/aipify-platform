import assert from "node:assert/strict";
import {
  CUSTOMER_LIFECYCLE_CATALOG,
  mayEnqueueCustomerLifecycleEmail,
} from "./customer-lifecycle-events";
import {
  prepareSellerLifecycleDraft,
  SELLER_LIFECYCLE_CATALOG,
} from "./seller-lifecycle-events";
import {
  DEFAULT_SHARED_COMMUNICATION_SETTINGS,
  maySendMandatoryOperationalAlert,
  maySendMarketingCommunication,
} from "./shared-communication-settings";

assert.ok(CUSTOMER_LIFECYCLE_CATALOG.length >= 16);
assert.equal(
  mayEnqueueCustomerLifecycleEmail({
    event: "product_purchased",
    paymentVerified: false,
  }).ok,
  false,
);
assert.equal(
  mayEnqueueCustomerLifecycleEmail({
    event: "product_purchased",
    paymentVerified: true,
  }).ok,
  false,
); // stripe receipt exception
assert.equal(
  mayEnqueueCustomerLifecycleEmail({
    event: "welcome_onboarding",
    paymentVerified: false,
  }).ok,
  true,
);

assert.ok(SELLER_LIFECYCLE_CATALOG.length >= 13);
const seller = prepareSellerLifecycleDraft({
  event: "seller_approved",
  locale: "en",
  tenantBrandKey: "merchant_program_alpha",
  recipientRef: "seller_user_1",
  correlationId: "app_99",
});
assert.equal(seller.ok, true);
assert.equal(
  prepareSellerLifecycleDraft({
    event: "seller_approved",
    locale: "en",
    tenantBrandKey: "merchant_program_alpha",
    recipientRef: "seller@example.com",
    correlationId: "app_99",
  }).ok,
  false,
);

const settings = {
  ...DEFAULT_SHARED_COMMUNICATION_SETTINGS,
  authorizedRecipientUserRefs: ["u1"],
  channelPreferences: {
    ...DEFAULT_SHARED_COMMUNICATION_SETTINGS.channelPreferences,
    platform: true,
    email: true,
  },
  marketingEmailOptIn: false,
};
assert.equal(maySendMarketingCommunication(settings), false);
assert.equal(maySendMandatoryOperationalAlert(settings, "platform"), true);

console.log("customer-lifecycle-events.test.ts: ok");
