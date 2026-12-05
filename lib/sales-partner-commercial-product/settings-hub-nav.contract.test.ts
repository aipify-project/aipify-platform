/**
 * Settings hub visible tabs after Program/Settlement consolidation.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SALES_PARTNER_OWNER_ROUTE_ALIASES } from "./owner-module-tabs";

const hub = readFileSync(
  join(
    process.cwd(),
    "components/app/sales-partner-commercial/SalesPartnerSettingsHubPanel.tsx",
  ),
  "utf8",
);

assert.match(hub, /VisibleSettingsTab/);
assert.match(hub, /SettingsTabNav/);
assert.match(hub, /tab=recruitment/);
assert.match(hub, /tab=commission/);
assert.match(hub, /tab=tracking/);
assert.match(hub, /tab=communication/);
assert.match(hub, /router\.replace\("\/app\/sales-partner\/settings\?tab=recruitment"\)/);
assert.match(hub, /router\.replace\("\/app\/sales-partner\/sales\?tab=settlements"\)/);
assert.doesNotMatch(hub, /id: "program"/);
assert.doesNotMatch(hub, /id: "settlement"/);

assert.equal(
  SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/settings?tab=program"],
  "/app/sales-partner/settings?tab=recruitment",
);
assert.equal(
  SALES_PARTNER_OWNER_ROUTE_ALIASES["/app/sales-partner/settings?tab=settlement"],
  "/app/sales-partner/sales?tab=settlements",
);

console.log("settings-hub-nav.contract.test.ts: ok");
