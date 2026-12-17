/**
 * Deterministic seller economics lifecycle — own-seller vs merchant isolation.
 * No Production money · no Stripe · no SQL.
 */
import assert from "node:assert/strict";
import {
  qualifyFixedCommission,
  qualifyPercentCommission,
} from "@/lib/product-catalog/commission-rules";
import {
  computeCommissionMinor,
  adjustCommissionOnRefund,
} from "./merchant-commission-math";
import {
  prepareCommissionOnPaid,
  prepareCommissionRefundCorrection,
  COMMISSION_SETTLEMENT_CONTRACT_ID,
} from "./commission-settlement-contracts";

// --- Aipify own-seller fixed program (Agent 1) ---
const monthFirst = qualifyFixedCommission({
  interval: "month",
  event: "first_confirmed_payment",
  paymentCaptured: true,
});
assert.equal(monthFirst.action, "register_pending");
assert.equal(
  monthFirst.action === "register_pending" ? monthFirst.reason : null,
  "monthly_first_payment_awaits_second_period",
);

const monthSecond = qualifyFixedCommission({
  interval: "month",
  event: "second_confirmed_paid_period",
  paymentCaptured: true,
});
assert.equal(monthSecond.action, "accrue");

const yearFirst = qualifyFixedCommission({
  interval: "year",
  event: "first_confirmed_payment",
  paymentCaptured: true,
});
assert.equal(yearFirst.action, "accrue");
assert.equal(
  yearFirst.action === "accrue" ? yearFirst.reason : null,
  "annual_on_first_paid_year",
);

const renewal = qualifyFixedCommission({
  interval: "month",
  event: "renewal",
  paymentCaptured: true,
});
assert.equal(renewal.action, "no_commission");
assert.equal(
  renewal.action === "no_commission" ? renewal.reason : null,
  "renewal_excluded",
);

const refund = qualifyFixedCommission({
  interval: "month",
  event: "refund",
  paymentCaptured: true,
});
assert.equal(refund.action, "reclassify");

// Own program percent shares Aipify qualification timeline (owner-activated).
assert.equal(
  qualifyPercentCommission({
    interval: "one_time",
    event: "first_confirmed_payment",
    paymentCaptured: true,
  }).action,
  "accrue",
);
assert.equal(
  qualifyPercentCommission({
    interval: "month",
    event: "renewal",
    paymentCaptured: true,
  }).action,
  "no_commission",
);

// --- Merchant program (tenant Sales Partner) — net-paid basis ---
const paid = prepareCommissionOnPaid({
  snapshot: { mode: "percent", basisPoints: 1500, currency: "NOK" },
  eligibleNetMinor: 49_900,
});
assert.equal(paid.paymentPhase, "payment_confirmed");
assert.equal(paid.earningPhase, "registered");
assert.equal(paid.commissionMinor, computeCommissionMinor(
  { mode: "percent", basisPoints: 1500, currency: "NOK" },
  49_900,
));

const fixedPaid = prepareCommissionOnPaid({
  snapshot: { mode: "fixed", fixedMinor: 2_500, currency: "NOK" },
  eligibleNetMinor: 49_900,
});
assert.equal(fixedPaid.commissionMinor, 2_500);

// Explicit zero net → zero percent commission; unset/invalid throws.
assert.equal(
  computeCommissionMinor({ mode: "percent", basisPoints: 1000, currency: "NOK" }, 0),
  0,
);
assert.throws(() =>
  computeCommissionMinor({ mode: "percent", basisPoints: 1000, currency: "NOK" }, -1),
);

const chargeback = prepareCommissionRefundCorrection({
  snapshot: { mode: "fixed", fixedMinor: 2_500, currency: "NOK" },
  originalEligibleNetMinor: 49_900,
  remainingEligibleNetMinor: 0,
  originalCommissionMinor: 2_500,
});
assert.equal(chargeback.paymentPhase, "refunded");
assert.equal(chargeback.commissionMinor, 0);
assert.equal(chargeback.adjustmentMinor, -2_500);

const partial = adjustCommissionOnRefund({
  snapshot: { mode: "percent", basisPoints: 1000, currency: "NOK" },
  originalEligibleNetMinor: 100_000,
  remainingEligibleNetMinor: 40_000,
  originalCommissionMinor: 10_000,
  fixedPartialPolicy: "keep_until_full_cancel",
});
assert.equal(partial.commissionMinor, 4_000);

// Settlement projection contract — moneyTransfer always false.
assert.equal(COMMISSION_SETTLEMENT_CONTRACT_ID, "merchant_commission_settlement_core_v1");

// Isolation note: own-seller qualifyFixedCommission must not be fed merchant percent snapshots.
assert.notEqual(
  monthSecond.action === "accrue" ? monthSecond.model : null,
  "percent",
);

console.log("seller-economics-lifecycle.test.ts: ok");
