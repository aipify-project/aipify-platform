import assert from "node:assert/strict";
import {
  evaluateProductionStarterLiveBindingProof,
  evaluateStarterStripeBindingProof,
  SALES_PARTNER_STARTER_STRIPE_BINDING,
  type StripePriceProof,
  type StripeProductProof,
} from "./stripe-retrieve";
import {
  buildCapacityUpgradeNotice,
  decideCancel,
  decideDowngrade,
  decideUpgrade,
  SALES_PARTNER_LEVEL_CAPACITY,
  SUBSCRIPTION_OPEN_YES_ITEMS,
} from "./subscription-lifecycle";
import { decideSalesPartnerSubscriptionChange } from "./subscription-change-policy";
import { decidePaymentRecovery } from "./payment-recovery";
import { validateAdminStripeBinding, defaultAdminCatalogRows } from "./admin-catalog-contract";
import {
  evaluateWebhookFixturePreRpc,
  SP_LICENSE_WEBHOOK_ADVERSARIAL_FIXTURES,
} from "./webhook-adversarial-fixtures";

const priceOk: StripePriceProof = {
  id: SALES_PARTNER_STARTER_STRIPE_BINDING.stripePriceId,
  livemode: false,
  active: true,
  currency: "NOK",
  unitAmount: 49900,
  type: "recurring",
  recurringInterval: "month",
  recurringIntervalCount: 1,
  taxBehavior: "exclusive",
  productId: SALES_PARTNER_STARTER_STRIPE_BINDING.stripeProductId,
};

const productOk: StripeProductProof = {
  id: SALES_PARTNER_STARTER_STRIPE_BINDING.stripeProductId,
  livemode: false,
  active: true,
  name: "Sales Partner Starter",
};

assert.deepEqual(evaluateStarterStripeBindingProof({ price: priceOk, product: productOk }), {
  ok: true,
});

assert.equal(
  evaluateStarterStripeBindingProof({
    price: { ...priceOk, livemode: true },
    product: productOk,
  }).ok,
  false,
);

assert.equal(
  evaluateProductionStarterLiveBindingProof({
    price: priceOk,
    product: productOk,
    livePriceId: priceOk.id,
    liveProductId: productOk.id,
  }).ok,
  false,
);

const livePrice: StripePriceProof = {
  ...priceOk,
  id: "price_live_starter_placeholder",
  livemode: true,
  productId: "prod_live_starter_placeholder",
};
const liveProduct: StripeProductProof = {
  ...productOk,
  id: "prod_live_starter_placeholder",
  livemode: true,
};
assert.deepEqual(
  evaluateProductionStarterLiveBindingProof({
    price: livePrice,
    product: liveProduct,
    livePriceId: "price_live_starter_placeholder",
    liveProductId: "prod_live_starter_placeholder",
  }),
  { ok: true },
);

assert.equal(SALES_PARTNER_LEVEL_CAPACITY.starter.maxActiveSellers, 10);
assert.equal(SALES_PARTNER_LEVEL_CAPACITY.business.monthlyNokExVat, 1499);
assert.equal(SALES_PARTNER_LEVEL_CAPACITY.custom.autoCheckout, false);

const up = decideUpgrade({ from: "starter", to: "business" });
assert.equal(up.allowed, true);
if (up.allowed) {
  assert.equal(up.mode, "immediate_proration");
  assert.equal(up.capacityDelta, 40);
}

assert.equal(decideUpgrade({ from: "business", to: "starter" }).allowed, false);
assert.equal(decideUpgrade({ from: "starter", to: "custom" }).allowed, false);

const downOk = decideDowngrade({
  from: "business",
  to: "starter",
  activeSellerCount: 5,
});
assert.equal(downOk.allowed, true);
if (downOk.allowed) {
  assert.equal(downOk.sellerDeletion, false);
  assert.equal(downOk.mode, "period_end");
}

const downBlocked = decideDowngrade({
  from: "business",
  to: "starter",
  activeSellerCount: 15,
});
assert.equal(downBlocked.allowed, false);
if (!downBlocked.allowed) {
  assert.equal(downBlocked.reason, "active_sellers_exceed_target_without_owner_yes");
}

const cancel = decideCancel({ levelKey: "starter" });
assert.equal(cancel.allowed, true);
if (cancel.allowed) {
  assert.equal(cancel.immediateRevoke, false);
  assert.equal(cancel.accessUntilPeriodEnd, true);
}

const change = decideSalesPartnerSubscriptionChange({
  action: "upgrade",
  from: "starter",
  to: "professional",
});
assert.equal(change.ok, true);

const notice = buildCapacityUpgradeNotice({ from: "starter", to: "enterprise" });
assert.equal(notice.maxActiveSellers, 250);

assert.ok(SUBSCRIPTION_OPEN_YES_ITEMS.some((i) => i.id === "YES_PRODUCTION_LIVE_STRIPE_PRICES"));

const grace = decidePaymentRecovery({
  stripeSubscriptionStatus: "past_due",
  daysPastDue: 1,
});
assert.equal(grace.action, "enter_grace");

const suspend = decidePaymentRecovery({
  stripeSubscriptionStatus: "past_due",
  daysPastDue: 10,
});
assert.equal(suspend.action, "suspend_access");

const restored = decidePaymentRecovery({ stripeSubscriptionStatus: "active" });
assert.equal(restored.action, "restore_on_paid");

const adminOk = validateAdminStripeBinding({
  levelKey: "starter",
  stripePriceId: priceOk.id,
  stripeProductId: productOk.id,
  proven: {
    livemode: false,
    currency: "NOK",
    unitAmountMinor: 49900,
    interval: "month",
    productId: productOk.id,
  },
  expectedEnvironment: "test",
});
assert.equal(adminOk.ok, true);

const adminLiveBlock = validateAdminStripeBinding({
  levelKey: "starter",
  stripePriceId: priceOk.id,
  stripeProductId: productOk.id,
  proven: {
    livemode: true,
    currency: "NOK",
    unitAmountMinor: 49900,
    interval: "month",
    productId: productOk.id,
  },
  expectedEnvironment: "test",
});
assert.equal(adminLiveBlock.ok, false);

assert.equal(defaultAdminCatalogRows().length, 5);

for (const fixture of SP_LICENSE_WEBHOOK_ADVERSARIAL_FIXTURES) {
  const result = evaluateWebhookFixturePreRpc(fixture);
  assert.equal(
    result.attempted,
    fixture.expectAttempted,
    `fixture ${fixture.id} attempted mismatch`,
  );
  if (fixture.expectReasonIncludes && result.reason) {
    assert.ok(
      result.reason.includes(fixture.expectReasonIncludes) ||
        fixture.expectReasonIncludes.includes(result.reason) ||
        result.reason === fixture.expectReasonIncludes,
      `fixture ${fixture.id}: got ${result.reason}, want ${fixture.expectReasonIncludes}`,
    );
  }
  if (!fixture.expectAttempted && fixture.expectReasonIncludes) {
    assert.equal(result.reason, fixture.expectReasonIncludes, fixture.id);
  }
}

console.log("v7-lifecycle.test.ts: ok", {
  fixtures: SP_LICENSE_WEBHOOK_ADVERSARIAL_FIXTURES.length,
  openYes: SUBSCRIPTION_OPEN_YES_ITEMS.length,
});
