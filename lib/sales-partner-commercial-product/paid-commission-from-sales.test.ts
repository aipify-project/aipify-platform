import assert from "node:assert/strict";
import { paidCommissionFromEconomyPayload } from "./paid-commission-from-sales";

assert.equal(paidCommissionFromEconomyPayload({ found: true, sales: [] }), 0);

assert.equal(
  paidCommissionFromEconomyPayload({
    sales: [
      { status: "approved_for_payout", snapshot_amount: 25, snapshot_currency: "NOK" },
      { status: "paid", snapshot_amount: 10, snapshot_currency: "NOK" },
      { status: "earned", snapshot_amount: 50, snapshot_currency: "NOK" },
    ],
  }),
  10,
);

assert.equal(
  paidCommissionFromEconomyPayload({
    stats: { paid_commissions: 40, payable_commissions: 25, currency: "NOK" },
    sales: [{ status: "paid", snapshot_amount: 999, snapshot_currency: "NOK" }],
  }),
  40,
);

assert.equal(
  paidCommissionFromEconomyPayload({
    sales: [
      { status: "paid", snapshot_amount: 10, snapshot_currency: "NOK" },
      { status: "paid", snapshot_amount: 10, snapshot_currency: "EUR" },
    ],
  }),
  null,
);

assert.equal(paidCommissionFromEconomyPayload({ found: true }), null);

console.log("paid-commission-from-sales.test.ts: ok");
