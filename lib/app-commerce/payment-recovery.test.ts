import assert from "node:assert/strict";
import {
  DEFAULT_PAST_DUE_GRACE_DAYS,
  decidePaymentRecovery,
} from "./payment-recovery";

assert.equal(DEFAULT_PAST_DUE_GRACE_DAYS, 5);

const withinGrace = decidePaymentRecovery({
  stripeSubscriptionStatus: "past_due",
  daysPastDue: 4,
});
assert.equal(withinGrace.action, "enter_grace");
if (withinGrace.action === "enter_grace") {
  assert.equal(withinGrace.graceDays, 5);
  assert.equal(withinGrace.mayOperateProgram, true);
}

const onBoundary = decidePaymentRecovery({
  stripeSubscriptionStatus: "past_due",
  daysPastDue: 5,
});
assert.equal(onBoundary.action, "enter_grace");

const afterGrace = decidePaymentRecovery({
  stripeSubscriptionStatus: "past_due",
  daysPastDue: 6,
});
assert.equal(afterGrace.action, "suspend_access");

const paid = decidePaymentRecovery({
  stripeSubscriptionStatus: "active",
  daysPastDue: 10,
});
assert.equal(paid.action, "restore_on_paid");

const canceled = decidePaymentRecovery({
  stripeSubscriptionStatus: "canceled",
});
assert.equal(canceled.action, "suspend_access");

console.log("payment-recovery.test.ts: ok");
