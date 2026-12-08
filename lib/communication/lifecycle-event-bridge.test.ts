import assert from "node:assert/strict";
import {
  bridgeCoreEventToCustomerLifecycle,
  bridgeCoreEventToOperational,
  bridgeCoreEventToSellerLifecycle,
  CORE_TO_OPERATIONAL_EVENT,
} from "./lifecycle-event-bridge";

assert.ok(Object.keys(CORE_TO_OPERATIONAL_EVENT).length >= 14);

const ops = bridgeCoreEventToOperational({
  coreEvent: "payment_received_without_entitlement",
  recordRef: "pay_1",
  title: "Entitlement missing",
  body: "Payment landed without license grant",
  configuredRecipients: [
    {
      userRef: "ops_1",
      roles: ["platform_finance_ops"],
      channels: { platform: true, push: true, email: true },
      locale: "en",
      minSeverity: "warning",
    },
  ],
});
assert.equal(ops.ok, true);
if (ops.ok) {
  assert.equal(ops.envelope.eventKey, "payment_received_entitlement_missing");
  assert.equal(ops.envelope.deliveryArmed.email, false);
}

assert.equal(
  bridgeCoreEventToCustomerLifecycle({
    coreEvent: "product_purchased",
    paymentVerified: true,
  }).ok,
  false,
); // stripe receipt exception

assert.equal(
  bridgeCoreEventToCustomerLifecycle({
    coreEvent: "welcome_onboarding",
    paymentVerified: false,
  }).ok,
  true,
);

const seller = bridgeCoreEventToSellerLifecycle({
  coreEvent: "seller_approved",
  locale: "en",
  tenantBrandKey: "merchant_brand_x",
  recipientRef: "seller_ref_1",
  correlationId: "app_1",
});
assert.equal(seller.ok, true);

console.log("lifecycle-event-bridge.test.ts: ok");
