import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  classifyCommercialEntitlementState,
  entitlementStateIsFalseUnlicensedRisk,
} from "./commercial-entitlement-state";

assert.equal(
  classifyCommercialEntitlementState({
    ready: false,
    mayOperate: false,
    reason: "rpc_error",
  }),
  "TEMPORARILY_UNAVAILABLE",
);

assert.equal(
  classifyCommercialEntitlementState({
    ready: false,
    mayOperate: false,
    reason: "timeout",
  }),
  "TEMPORARILY_UNAVAILABLE",
);

assert.equal(
  classifyCommercialEntitlementState({
    ready: false,
    mayOperate: false,
    reason: "commercial_license_missing",
  }),
  "UNLICENSED",
);

assert.equal(
  classifyCommercialEntitlementState({
    ready: true,
    mayOperate: true,
    licenseStatus: "active",
  }),
  "ACTIVE",
);

assert.equal(
  classifyCommercialEntitlementState({
    ready: true,
    mayOperate: false,
    licenseStatus: "expired",
  }),
  "EXPIRED",
);

assert.equal(
  classifyCommercialEntitlementState({
    ready: true,
    mayOperate: false,
    licenseStatus: "grace_period",
  }),
  "ACTIVATION_PENDING",
);

assert.equal(entitlementStateIsFalseUnlicensedRisk("TEMPORARILY_UNAVAILABLE"), true);
assert.equal(entitlementStateIsFalseUnlicensedRisk("UNLICENSED"), false);

const panel = readFileSync(
  join(process.cwd(), "lib/app-commerce/commercial-panel-access.ts"),
  "utf8",
);
assert.match(panel, /Promise\.all/);
assert.match(panel, /resolveCommercialPanelAccessCached/);
assert.match(panel, /TEMPORARILY_UNAVAILABLE/);
assert.match(panel, /includeMembershipSummary/);
assert.doesNotMatch(panel, /catch \{\s*return \{ kind: "denied"/);

const layout = readFileSync(join(process.cwd(), "app/app/sales-partner/layout.tsx"), "utf8");
assert.match(layout, /unavailable/);
assert.match(layout, /entitlementTemporarilyUnavailableTitle/);
assert.doesNotMatch(layout, /csp_partner_or_commercial_license_required/);

const shell = readFileSync(
  join(process.cwd(), "components/app/sales-partner-commercial/SalesPartnerCommercialShell.tsx"),
  "utf8",
);
assert.doesNotMatch(shell, /SalesPartnerOwnerTabNav/);

const icons = readFileSync(join(process.cwd(), "components/dashboard/nav-icons.tsx"), "utf8");
assert.match(icons, /case "salesPartnerSellers"/);
assert.match(icons, /case "salesPartnerMarketing"/);
assert.match(icons, /case "salesPartnerMessages"/);
assert.match(icons, /case "salesPartnerSettings"/);

console.log("commercial-entitlement-state.test.ts: ok");
