import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  getLicensesHubActiveTabId,
  LICENSE_ACTIVATED_SERVICES_LINEAGE,
  LICENSES_HUB_TABS,
  shouldShowLicensesHubTabs,
} from "./licenses-hub";
import { LOCALES } from "@/lib/i18n/config";

assert.deepEqual(
  LICENSES_HUB_TABS.map((tab) => tab.id),
  ["overview", "register", "entitlements", "installations", "domains", "history"],
);
assert.equal(getLicensesHubActiveTabId("/platform/licenses"), "overview");
assert.equal(getLicensesHubActiveTabId("/platform/licenses/register"), "register");
assert.equal(getLicensesHubActiveTabId("/platform/licenses/history"), "history");
assert.equal(shouldShowLicensesHubTabs("/platform/licenses/domains"), true);
assert.equal(shouldShowLicensesHubTabs("/platform/billing/licenses"), false);

assert.equal(LICENSE_ACTIVATED_SERVICES_LINEAGE.isCommercialProductCount, false);
assert.equal(LICENSE_ACTIVATED_SERVICES_LINEAGE.unit, "tenant_modules_enabled_rows");
assert.match(LICENSE_ACTIVATED_SERVICES_LINEAGE.field, /active_count/);

const ROOT = process.cwd();
for (const locale of LOCALES) {
  const dict = JSON.parse(
    readFileSync(join(ROOT, "locales", locale, "platform.json"), "utf8"),
  ) as {
    licensesHub?: { tabs?: Record<string, string>; title?: string };
    customers?: { licensesOverview?: Record<string, string> };
  };
  assert.ok(dict.licensesHub?.title, `${locale} missing licensesHub.title`);
  assert.ok(dict.licensesHub?.tabs?.history, `${locale} missing history tab`);
  assert.ok(
    dict.customers?.licensesOverview?.servicesTechnicalNote,
    `${locale} missing servicesTechnicalNote`,
  );
}

const migration = readFileSync(
  join(ROOT, "supabase/migrations/20261934900000_platform_portal_licenses_overview.sql"),
  "utf8",
);
assert.match(migration, /active_service_count/);
assert.match(migration, /tenant_modules/);

console.log("licenses-hub.test.ts: ok");
