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
    reason: "commercial_lane_timeout",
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
assert.match(panel, /resolveCommercialPanelAccessCached/);
assert.match(panel, /TEMPORARILY_UNAVAILABLE/);
assert.match(panel, /includeMembershipSummary/);
assert.match(panel, /Commercial lane first/);
assert.match(panel, /buildCommercialAllowed/);
assert.doesNotMatch(panel, /catch \{\s*return \{ kind: "denied"/);
// Inside the cached resolver: commercial lane starts before partners portal call.
const cached = panel.slice(panel.indexOf("resolveCommercialPanelAccessCached"));
const commercialFirstIdx = cached.indexOf("Commercial lane first");
const partnersIdx = cached.indexOf("resolvePartnersPortalServerAccess()");
assert.ok(commercialFirstIdx > 0, "commercial-first comment required");
assert.ok(partnersIdx > commercialFirstIdx, "CSP portal resolve must follow commercial-first comment");

const resolveTenant = readFileSync(
  join(process.cwd(), "lib/app-commerce/resolve-tenant.ts"),
  "utf8",
);
assert.match(resolveTenant, /getAuthenticatedUserFromSession/);
assert.match(resolveTenant, /getRequestAppOrganizationContext/);
assert.doesNotMatch(resolveTenant, /auth\.getUser\(\)/);

const loadPage = readFileSync(
  join(process.cwd(), "lib/sales-partner-commercial-product/load-commercial-page.ts"),
  "utf8",
);
assert.match(loadPage, /includeMembershipSummary: false/);
assert.doesNotMatch(loadPage, /readTenantCommercialMembershipSummary/);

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

const sidebar = readFileSync(
  join(process.cwd(), "components/dashboard/GroupedSidebar.tsx"),
  "utf8",
);
assert.match(sidebar, /group\.id !== "salesPartner"/);

const appLoading = readFileSync(join(process.cwd(), "app/app/loading.tsx"), "utf8");
assert.match(appLoading, /AipifyLoader/);

console.log("commercial-entitlement-state.test.ts: ok");
