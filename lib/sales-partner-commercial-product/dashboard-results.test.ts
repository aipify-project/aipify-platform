import assert from "node:assert/strict";
import { buildDashboardResultsView } from "./dashboard-results";
import { MERCHANT_LEDGER_CORE_READY, resolveMerchantLedgerStatus } from "./merchant-ledger-status";

assert.equal(MERCHANT_LEDGER_CORE_READY, true);

const empty = buildDashboardResultsView({
  sales: resolveMerchantLedgerStatus("sales"),
  commissions: resolveMerchantLedgerStatus("commissions"),
});
assert.equal(empty.kind, "empty");
assert.equal(empty.kpis.confirmedSalesCount, 0);
assert.equal(empty.series.length, 0);

const populated = buildDashboardResultsView({
  sales: { surface: "sales", kind: "populated", notice: "ledger_populated", rowCount: 2 },
  commissions: {
    surface: "commissions",
    kind: "populated",
    notice: "ledger_populated",
    rowCount: 2,
  },
  kpis: {
    confirmedSalesCount: 2,
    netRevenueMinor: 10000,
    commissionEarnedMinor: 2000,
    currency: "NOK",
  },
  series: [
    { month: "2026-11", revenueMinor: 10000, commissionMinor: 2000, currency: "NOK" },
    { month: "demo", revenueMinor: 1, commissionMinor: 1, currency: "NOK" },
  ],
});
assert.equal(populated.kind, "populated");
assert.equal(populated.series.length, 1);
assert.equal(populated.series[0]?.month, "2026-11");

console.log("dashboard-results.test.ts: ok");
