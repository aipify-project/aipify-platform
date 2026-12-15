import assert from "node:assert/strict";
import {
  listJourneyAutomationCoverage,
  prepareCustomerLifecycleIntent,
  resolveJourneyHandler,
} from "./customer-journey-orchestrator";

const purchase = prepareCustomerLifecycleIntent({
  event: "product_purchased",
  paymentVerified: true,
});
assert.equal(purchase.ok, true);
if (purchase.ok) {
  assert.equal(purchase.stripeReceiptOwnedExternally, true);
  assert.equal(purchase.outboundSendArmed, false);
}

const blocked = prepareCustomerLifecycleIntent({
  event: "product_activation_success",
  paymentVerified: false,
});
assert.equal(blocked.ok, false);

const coverage = listJourneyAutomationCoverage();
assert.ok(coverage.lifecycleEvents >= 10);
assert.ok(coverage.domainHandlers >= 10);
assert.equal(coverage.outboundDisarmed, true);

assert.ok(resolveJourneyHandler("booking.confirmation"));
assert.ok(resolveJourneyHandler("rental.handover"));
assert.ok(resolveJourneyHandler("page_studio.draft_saved"));

console.log("communication/customer-journey-orchestrator.test.ts: ok");
