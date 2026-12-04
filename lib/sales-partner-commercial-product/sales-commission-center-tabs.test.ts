import assert from "node:assert/strict";
import {
  parseSalesCommissionCenterTab,
  salesCommissionCenterTabHref,
} from "./sales-commission-center-tabs";

assert.equal(parseSalesCommissionCenterTab(null), "overview");
assert.equal(parseSalesCommissionCenterTab("sales"), "sales");
assert.equal(parseSalesCommissionCenterTab("rules"), "products");
assert.equal(parseSalesCommissionCenterTab("reports"), "reports");
assert.equal(salesCommissionCenterTabHref("overview"), "/app/sales-partner/sales");
assert.equal(
  salesCommissionCenterTabHref("settlements"),
  "/app/sales-partner/sales?tab=settlements",
);

console.log("sales-commission-center-tabs.test.ts: ok");
