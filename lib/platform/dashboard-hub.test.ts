import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DASHBOARD_HUB_TABS,
  DASHBOARD_PERIOD_SERIES_AVAILABLE,
  dashboardHubHref,
  dashboardPeriodToFinanceSeriesParams,
  parseDashboardHubTab,
  parseDashboardPeriod,
} from "./dashboard-hub";
import { LOCALES } from "@/lib/i18n/config";

assert.deepEqual(
  DASHBOARD_HUB_TABS.map((tab) => tab.id),
  ["overview", "sales", "customers", "products", "support", "operations"],
);
assert.equal(parseDashboardHubTab(null), "overview");
assert.equal(parseDashboardHubTab("sales"), "sales");
assert.equal(parseDashboardHubTab("bogus"), "overview");
assert.equal(parseDashboardPeriod(null), "30d");
assert.equal(parseDashboardPeriod("7d"), "7d");
assert.equal(dashboardHubHref("overview"), "/platform");
assert.equal(dashboardHubHref("support", "7d"), "/platform?tab=support&period=7d");
assert.equal(DASHBOARD_PERIOD_SERIES_AVAILABLE, true);
assert.equal(dashboardPeriodToFinanceSeriesParams("7d").grain, "day");
assert.equal(dashboardPeriodToFinanceSeriesParams("12m").grain, "month");

const ROOT = process.cwd();
for (const locale of LOCALES) {
  const dict = JSON.parse(
    readFileSync(join(ROOT, "locales", locale, "platform.json"), "utf8"),
  ) as {
    dashboardHub?: { tabs?: Record<string, string>; title?: string; periodSeriesUnavailable?: string };
  };
  assert.ok(dict.dashboardHub?.title, `${locale} missing dashboardHub.title`);
  assert.ok(dict.dashboardHub?.tabs?.operations, `${locale} missing operations tab`);
  assert.ok(
    dict.dashboardHub?.periodSeriesUnavailable,
    `${locale} missing periodSeriesUnavailable`,
  );
}

const panel = readFileSync(
  join(ROOT, "components/platform/platform-portal/PlatformPortalDashboardPanel.tsx"),
  "utf8",
);
assert.match(panel, /data-dashboard-hub="v1"/);
assert.match(panel, /parseDashboardHubTab/);
assert.match(panel, /AipifyStatusBadge|AttentionStatusIcon|FinanceCashSeriesChart/);
assert.match(panel, /finance-metrics/);
assert.doesNotMatch(panel, /data-quick-action=/);

console.log("dashboard-hub.test.ts: ok");
