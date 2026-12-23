import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { presentAppNavFromCapabilities } from "@/lib/app-portal/canonical-nav/present-from-capabilities";
import {
  buildFailClosedAppMenuCapabilityBundle,
  resolveAppMenuCapabilityBundle,
} from "@/lib/core/app-menu-capability/resolve";
import { isPendingSellerSupportPath } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { isSellerAppSurface } from "@/lib/tenant/resolve-app-layout-branch";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const t = (key: string) => key;

const supportApiFiles = [
  "app/api/aipify/support-requests/route.ts",
  "app/api/aipify/support-requests/[id]/route.ts",
  "app/api/aipify/support-requests/[id]/reply/route.ts",
  "app/api/aipify/support-requests/[id]/reopen/route.ts",
];

for (const file of supportApiFiles) {
  const source = read(file);
  assert.match(source, /auth\.getUser/);
  assert.doesNotMatch(source, /seller-operational-access/);
  assert.doesNotMatch(source, /requireApprovedCspOperational/);
  assert.doesNotMatch(source, /partnerStatus/);
  assert.doesNotMatch(source, /list_partner_support_requests/);
}

assert.match(read("app/api/aipify/support-requests/route.ts"), /list_app_portal_support_requests/);
assert.match(read("app/api/aipify/support-requests/route.ts"), /create_app_portal_support_request/);
assert.match(read("app/api/aipify/support-requests/[id]/route.ts"), /get_app_portal_support_request/);
assert.match(read("app/api/aipify/support-requests/[id]/reply/route.ts"), /reply_app_portal_support_request/);

const layout = read("app/app/layout.tsx");
assert.match(layout, /href: "\/app\/support\/requests\?new=1"/);
assert.match(layout, /shell\.topbar\.contactSupport/);
assert.match(layout, /isSellerAppSurface\(requestPathname\)/);

assert.equal(isSellerAppSurface("/app/support/requests"), true);
assert.equal(isSellerAppSurface("/app/support/requests/case-1"), true);
assert.equal(isPendingSellerSupportPath("/app/support/requests"), true);

const emptyCtx = {
  organizationId: "org-1",
  userId: "user-1",
  role: "organization_member",
  featureEnabled: new Map<string, boolean>(),
  permissionGranted: new Map<string, boolean>(),
  activePackKeys: new Set<string>(),
  pendingPackKeys: new Set<string>(),
  revokedPackKeys: new Set<string>(),
  activeModuleKeys: new Set<string>(),
};

function supportTicketHref(presented: { navConfig: { id: string; href: string }[] }): string | undefined {
  return presented.navConfig.find((item) => item.id === "supportTickets")?.href;
}

const approvedBundle = resolveAppMenuCapabilityBundle({
  ...emptyCtx,
  salesPartnerAuthorized: true,
  growthPartnersAuthorized: true,
});
assert.equal(
  supportTicketHref(
    presentAppNavFromCapabilities(approvedBundle, t, { growthPartnersAuthorized: true }),
  ),
  "/app/support/requests",
);

const pendingBundle = resolveAppMenuCapabilityBundle(emptyCtx);
assert.equal(
  supportTicketHref(
    presentAppNavFromCapabilities(pendingBundle, t, { pendingSellerApplication: true }),
  ),
  "/app/support/requests",
);

const closedBundle = buildFailClosedAppMenuCapabilityBundle({
  organizationId: null,
  userId: "user-1",
  role: null,
});
assert.equal(
  supportTicketHref(
    presentAppNavFromCapabilities(closedBundle, t, { pendingSellerApplication: true }),
  ),
  "/app/support/requests",
);

const candidate = read(
  "docs/platform/sql-candidates/20261221023000_app_support_access_without_paid_license_v1_production.sql",
);
assert.match(candidate, /_apsr271_company_for_seller_profile/);
assert.doesNotMatch(candidate, /:=\s*public\._apsf260_require_app_access/);
assert.match(candidate, /support_customer_link_missing/);
assert.doesNotMatch(candidate, /list_partner_support_requests/);

const canView = read("supabase/migrations/20261540000000_app_portal_support_request_center_phase271.sql");
assert.match(canView, /p_ctx->>'user_id'/);
assert.match(canView, /p_created_by/);

console.log("seller customer support access contract pass");
