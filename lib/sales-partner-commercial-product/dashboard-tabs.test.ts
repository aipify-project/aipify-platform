import assert from "node:assert/strict";
import {
  parseSalesPartnerDashboardTab,
  salesPartnerDashboardTabHref,
  SALES_PARTNER_DASHBOARD_TAB_IDS,
  REQUIRED_SETUP_STEP_COUNT,
  CAPACITY_NEAR_PERCENT,
} from "./dashboard-tabs";

assert.equal(parseSalesPartnerDashboardTab(null), "overview");
assert.equal(parseSalesPartnerDashboardTab("bogus"), "overview");
assert.equal(parseSalesPartnerDashboardTab("setup"), "setup");
assert.equal(parseSalesPartnerDashboardTab("Oppsett"), "setup");
assert.equal(parseSalesPartnerDashboardTab("rekruttering"), "recruitment");
assert.equal(parseSalesPartnerDashboardTab("aktivitet"), "activity");
assert.equal(parseSalesPartnerDashboardTab("resultater"), "results");
assert.equal(salesPartnerDashboardTabHref("overview"), "/app/sales-partner");
assert.equal(salesPartnerDashboardTabHref("setup"), "/app/sales-partner?tab=setup");
assert.equal(SALES_PARTNER_DASHBOARD_TAB_IDS.length, 5);
assert.equal(REQUIRED_SETUP_STEP_COUNT, 5);
assert.equal(CAPACITY_NEAR_PERCENT, 80);

console.log("dashboard-tabs.test.ts: ok");
