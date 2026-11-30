/**
 * P0: Customer APP shell must never invent Platform Admin / Company as verified identity.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hasStableCustomerOrganizationContext,
  isTransientOrganizationContext,
  resolveSidebarPhaseAfterFetch,
} from "@/lib/app/organization-context-sidebar";
import type { AppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";

const platformProvider = readFileSync(
  join(process.cwd(), "components/platform/PlatformProfileProvider.tsx"),
  "utf8",
);
assert.match(
  platformProvider,
  /displayName:\s*""/,
  "usePlatformProfile outside provider must not default displayName to Platform Admin",
);
assert.doesNotMatch(
  platformProvider,
  /return ctx \?\? \{ platformAdmin: null, displayName: "Platform Admin"/,
);

const shell = readFileSync(join(process.cwd(), "components/dashboard/DashboardShell.tsx"), "utf8");
assert.match(shell, /isCustomerShell/);
assert.match(shell, /never present Platform Admin identity/);

const transient: AppOrganizationContext = {
  authenticated: true,
  state: "database_execution_error",
  user_role: null,
  organization_role: null,
  company_id: null,
  customer_id: null,
  organization_id: null,
  workspace_name: null,
  licensed_to: null,
  plan_name: null,
  license_status: null,
  has_customer: false,
  has_organization_membership: false,
  has_app_access: false,
  can_access_self_support: false,
  eligible_organization_count: null,
};

assert.equal(isTransientOrganizationContext(transient), true);
assert.equal(hasStableCustomerOrganizationContext(transient), false);
assert.equal(
  resolveSidebarPhaseAfterFetch({
    fetchResult: { ok: true, context: transient },
    context: transient,
    profileFallback: null,
  }),
  "transient_error",
);
assert.equal(
  resolveSidebarPhaseAfterFetch({
    fetchResult: { ok: true, context: transient },
    context: transient,
    profileFallback: { companyName: "Customer Org", isPlatform: false },
  }),
  "ready",
);

const orgApi = readFileSync(join(process.cwd(), "app/api/app/organization-context/route.ts"), "utf8");
assert.match(orgApi, /database_execution_error/);
assert.doesNotMatch(orgApi, /status:\s*400/);

console.log("customer-shell-identity.test.ts: ok");
