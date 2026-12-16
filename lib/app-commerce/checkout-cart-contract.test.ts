import assert from "node:assert/strict";
import {
  CHECKOUT_CART_CONTRACT_ID,
  isQuantityPurchaseProductKey,
  resolveCheckoutQuantity,
  validateCheckoutCart,
} from "./checkout-cart-contract";
import {
  COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID,
  prepareCommercialJourneyEvent,
} from "./commercial-journey-events";

{
  const alone = validateCheckoutCart([
    {
      offerId: "extra_emp_month",
      productKey: "buddy_business_extra_employee",
      kind: "addon",
      billingInterval: "month",
      stripePriceId: "price_extra",
      quantity: 2,
      dependsOnProductKeys: ["kompis_bedrift"],
    },
  ]);
  assert.equal(alone.ok, false);
  if (!alone.ok) assert.equal(alone.reason, "addon_alone_forbidden");
}

{
  const ok = validateCheckoutCart([
    {
      offerId: "bedrift_starter_month",
      productKey: "kompis_bedrift",
      kind: "main",
      billingInterval: "month",
      stripePriceId: "price_main",
      quantity: 1,
    },
    {
      offerId: "extra_emp_month",
      productKey: "buddy_business_extra_employee",
      kind: "addon",
      billingInterval: "month",
      stripePriceId: "price_extra",
      quantity: 3,
      dependsOnProductKeys: ["kompis_bedrift"],
    },
    {
      offerId: "design_pack",
      productKey: "design_pack",
      kind: "one_time_addon",
      billingInterval: "one_time",
      stripePriceId: "price_1UkRu5JYPkrdM68VKnLrnxNj",
      quantity: 1,
      dependsOnProductKeys: ["kompis_bedrift", "kompis_web"],
    },
  ]);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.contractId, CHECKOUT_CART_CONTRACT_ID);
    assert.equal(ok.subscriptionItems.length, 2);
    assert.equal(ok.oneTimeItems.length, 1);
    assert.equal(ok.moneyTrustedFromClient, false);
  }
}

{
  const mismatch = validateCheckoutCart([
    {
      offerId: "main_year",
      productKey: "kompis_bedrift",
      kind: "main",
      billingInterval: "year",
      stripePriceId: "price_main",
      quantity: 1,
    },
    {
      offerId: "extra_month",
      productKey: "buddy_business_extra_employee",
      kind: "addon",
      billingInterval: "month",
      stripePriceId: "price_extra",
      quantity: 1,
      dependsOnProductKeys: ["kompis_bedrift"],
    },
  ]);
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.reason, "interval_mismatch");
}

{
  const recur = validateCheckoutCart([
    {
      offerId: "main",
      productKey: "kompis_web",
      kind: "main",
      billingInterval: "month",
      stripePriceId: "price_main",
      quantity: 1,
    },
    {
      offerId: "design",
      productKey: "design_pack",
      kind: "one_time_addon",
      billingInterval: "month",
      stripePriceId: "price_dp",
      quantity: 1,
      dependsOnProductKeys: ["kompis_web"],
    },
  ]);
  assert.equal(recur.ok, false);
  if (!recur.ok) assert.equal(recur.reason, "one_time_cannot_recur");
}

{
  const denied = prepareCommercialJourneyEvent({
    eventKind: "purchase_confirmed",
    idempotencyKey: "evt_1",
    tenantId: "tenant_a",
    productKey: "kompis_web",
    correlationId: "corr_1",
    committedAtIso: "2026-12-15T00:00:00.000Z",
    paymentVerified: false,
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, "payment_not_verified");

  const ready = prepareCommercialJourneyEvent({
    eventKind: "purchase_confirmed",
    idempotencyKey: "evt_1",
    tenantId: "tenant_a",
    productKey: "kompis_web",
    correlationId: "corr_1",
    committedAtIso: "2026-12-15T00:00:00.000Z",
    paymentVerified: true,
  });
  assert.equal(ready.ok, true);
  if (ready.ok) {
    assert.equal(ready.envelope.contractId, COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID);
  }
}

{
  assert.equal(isQuantityPurchaseProductKey("kompis_bedrift_extra_employee"), true);
  assert.equal(isQuantityPurchaseProductKey("kompis_web"), false);
  assert.equal(resolveCheckoutQuantity("kompis_bedrift_extra_employee", 5), 5);
  assert.equal(resolveCheckoutQuantity("kompis_web", 5), 1);
  assert.equal(resolveCheckoutQuantity("extra_domain", 99), 50);
}

console.log("checkout-cart-contract.test.ts: ok");
