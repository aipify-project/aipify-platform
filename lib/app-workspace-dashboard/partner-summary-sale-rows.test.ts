import assert from "node:assert/strict";
import test from "node:test";
import { buildWorkspacePartnerSummary } from "./partner-summary";

const overview = {
  partner: { id: "p1", status: "active", display_name: "Partner" },
  products: [],
};

test("empty qualified-sale list yields verified zero commissions", () => {
  const summary = buildWorkspacePartnerSummary({
    authorized: true,
    overviewPayload: overview,
    economyPayload: { found: true, scope: "partner", sales: [] },
  });
  assert.equal(summary.availability, "authorized");
  assert.equal(summary.kpis.registeredSales, 0);
  assert.equal(summary.kpis.pendingCommission, 0);
  assert.equal(summary.kpis.earnedCommission, 0);
  assert.equal(summary.kpis.payableCommission, 0);
});

test("sale-row snapshots fill pending, earned, and payable without using payable as paid", () => {
  const summary = buildWorkspacePartnerSummary({
    authorized: true,
    overviewPayload: overview,
    economyPayload: {
      found: true,
      sales: [
        {
          id: "s1",
          status: "registered_awaiting_second_payment",
          snapshot_amount: 100,
          snapshot_currency: "NOK",
        },
        {
          id: "s2",
          status: "earned",
          snapshot_amount: "50.5",
          snapshot_currency: "NOK",
        },
        {
          id: "s3",
          status: "approved_for_payout",
          snapshot_amount: 25,
          snapshot_currency: "NOK",
        },
        {
          id: "s4",
          status: "paid",
          snapshot_amount: 10,
          snapshot_currency: "NOK",
        },
      ],
    },
  });
  assert.equal(summary.kpis.registeredSales, 4);
  assert.equal(summary.kpis.pendingCommission, 100);
  assert.equal(summary.kpis.earnedCommission, 85.5);
  assert.equal(summary.kpis.payableCommission, 25);
  assert.equal(summary.kpis.currency, "NOK");
});

test("mixed currency or missing snapshot leaves commission money unverified", () => {
  const mixed = buildWorkspacePartnerSummary({
    authorized: true,
    overviewPayload: overview,
    economyPayload: {
      sales: [
        { status: "earned", snapshot_amount: 10, snapshot_currency: "NOK" },
        { status: "earned", snapshot_amount: 10, snapshot_currency: "EUR" },
      ],
    },
  });
  assert.equal(mixed.kpis.registeredSales, 2);
  assert.equal(mixed.kpis.earnedCommission, null);
  assert.equal(mixed.kpis.payableCommission, null);

  const missingAmount = buildWorkspacePartnerSummary({
    authorized: true,
    overviewPayload: overview,
    economyPayload: [{ id: "s1" }, { id: "s2" }, { id: "s3" }],
  });
  assert.equal(missingAmount.kpis.registeredSales, 3);
  assert.equal(missingAmount.kpis.payableCommission, null);
});

test("Core stats remain authoritative when present", () => {
  const summary = buildWorkspacePartnerSummary({
    authorized: true,
    overviewPayload: overview,
    economyPayload: {
      stats: {
        registered_sales: 3,
        pending_commissions: 100,
        earned_commissions: 50,
        payable_commissions: 25,
        currency: "NOK",
      },
      sales: [
        {
          status: "earned",
          snapshot_amount: 999,
          snapshot_currency: "NOK",
        },
      ],
    },
  });
  assert.equal(summary.kpis.registeredSales, 3);
  assert.equal(summary.kpis.pendingCommission, 100);
  assert.equal(summary.kpis.earnedCommission, 50);
  assert.equal(summary.kpis.payableCommission, 25);
});
