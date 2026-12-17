import assert from "node:assert/strict";
import {
  parseSalesCommissionCenterTab,
  SALES_COMMISSION_RULES_REDIRECT,
  salesCommissionCenterTabHref,
} from "./sales-commission-center-tabs";

assert.equal(parseSalesCommissionCenterTab(null), "overview");
assert.equal(parseSalesCommissionCenterTab("sales"), "sales");
assert.equal(parseSalesCommissionCenterTab("rules"), "rules_redirect");
assert.equal(parseSalesCommissionCenterTab("reports"), "reports");
assert.equal(
  SALES_COMMISSION_RULES_REDIRECT,
  "/app/sales-partner/settings?tab=commission",
);
assert.equal(salesCommissionCenterTabHref("overview"), "/app/sales-partner/sales");
assert.equal(
  salesCommissionCenterTabHref("settlements"),
  "/app/sales-partner/sales?tab=settlements",
);

console.log("sales-commission-center-tabs.test.ts: ok");
