import assert from "node:assert/strict";
import {
  adjustCommissionOnRefund,
  computeCommissionMinor,
  majorToMinor,
  minorToMajor,
} from "./merchant-commission-math";

assert.equal(majorToMinor(10.005, "NOK"), 1001);
assert.equal(minorToMajor(1001, "NOK"), 10.01);

assert.equal(
  computeCommissionMinor({ mode: "fixed", fixedMinor: 5000, currency: "NOK" }, 100_000),
  5000,
);
assert.equal(
  computeCommissionMinor({ mode: "percent", basisPoints: 1000, currency: "NOK" }, 100_000),
  10_000,
);

const refundPct = adjustCommissionOnRefund({
  snapshot: { mode: "percent", basisPoints: 1000, currency: "NOK" },
  originalEligibleNetMinor: 100_000,
  remainingEligibleNetMinor: 50_000,
  originalCommissionMinor: 10_000,
  fixedPartialPolicy: "keep_until_full_cancel",
});
assert.equal(refundPct.commissionMinor, 5000);
assert.equal(refundPct.adjustmentMinor, -5000);

const refundFixed = adjustCommissionOnRefund({
  snapshot: { mode: "fixed", fixedMinor: 5000, currency: "NOK" },
  originalEligibleNetMinor: 100_000,
  remainingEligibleNetMinor: 50_000,
  originalCommissionMinor: 5000,
  fixedPartialPolicy: "keep_until_full_cancel",
});
assert.equal(refundFixed.commissionMinor, 5000);
assert.equal(refundFixed.policy, "fixed_keep_until_full_cancel");

const fullCancel = adjustCommissionOnRefund({
  snapshot: { mode: "fixed", fixedMinor: 5000, currency: "NOK" },
  originalEligibleNetMinor: 100_000,
  remainingEligibleNetMinor: 0,
  originalCommissionMinor: 5000,
  fixedPartialPolicy: "keep_until_full_cancel",
});
assert.equal(fullCancel.commissionMinor, 0);
assert.equal(fullCancel.adjustmentMinor, -5000);

console.log("sales-partner-commercial-product/merchant-commission-math.test.ts: ok");
