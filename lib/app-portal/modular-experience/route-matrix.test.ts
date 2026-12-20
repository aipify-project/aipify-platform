/**
 * Route acceptance matrix for APP modular experience (Agent 2).
 * Executes against nav contracts + program context — not Production E2E.
 */
import assert from "node:assert/strict";
import {
  APP_PORTAL_NAV_GROUPS,
  SALES_PARTNER_MODULE_NAV,
  SALES_PARTNER_SECONDARY_NAV,
} from "@/lib/app-portal/nav-config";
import { resolveAppMenuCapabilityBundle } from "@/lib/core/app-menu-capability/resolve";
import { presentAppNavFromCapabilities } from "@/lib/app-portal/canonical-nav/present-from-capabilities";
import {
  buildAppProgramContextSnapshot,
  buildGrowthPartnersProgram,
  buildSalesPartnerCommercialProgram,
} from "@/lib/app-portal/program-context";
import { selectProgramTypeForPathname } from "@/lib/app-portal/program-context/select";
import { buildEntitledModuleEntryCards } from "@/lib/app-portal/module-entry";
import { resolveSoftwareModuleAccess } from "@/lib/app-module-manifest/resolve";

const t = (key: string) => key;

function emptyCtx(overrides: Record<string, unknown> = {}) {
  return {
    organizationId: "org-1",
    userId: "user-1",
    role: "organization_owner",
    featureEnabled: new Map<string, boolean>(),
    permissionGranted: new Map<string, boolean>(),
    activePackKeys: new Set<string>(),
    pendingPackKeys: new Set<string>(),
    revokedPackKeys: new Set<string>(),
    activeModuleKeys: new Set<string>(["website_kompis", "kompis_bedrift"]),
    ...overrides,
  };
}

// Compact Sales Partner primary = 6 destinations (rebuild IA)
assert.equal(SALES_PARTNER_MODULE_NAV.length, 6);
assert.deepEqual(
  SALES_PARTNER_MODULE_NAV.map((i) => i.id),
  [
    "salesPartnerOverview",
    "salesPartnerSellers",
    "salesPartnerSales",
    "salesPartnerMarketing",
    "salesPartnerMessages",
    "salesPartnerSettings",
  ],
);
assert.ok(SALES_PARTNER_SECONDARY_NAV.some((i) => i.id === "salesPartnerProducts"));
assert.ok(APP_PORTAL_NAV_GROUPS.some((g) => g.id === "growthPartners"));

// Dual membership: both nav groups visible independently
const dualBundle = resolveAppMenuCapabilityBundle(
  emptyCtx({
    salesPartnerAuthorized: true,
    growthPartnersAuthorized: true,
    salesPartnerCommercialAuthorized: true,
  }),
);
const dualPresented = presentAppNavFromCapabilities(dualBundle, t);
assert.ok(dualPresented.navGroups.some((g) => g.id === "salesPartner"));
assert.ok(dualPresented.navGroups.some((g) => g.id === "growthPartners"));
assert.equal(
  dualPresented.navGroups.find((g) => g.id === "salesPartner")?.items.length,
  6,
);

// CSP-only: Growth Partners yes, commercial Sales Partner no
const cspBundle = resolveAppMenuCapabilityBundle(
  emptyCtx({
    salesPartnerAuthorized: true,
    growthPartnersAuthorized: true,
    salesPartnerCommercialAuthorized: false,
  }),
);
const cspPresented = presentAppNavFromCapabilities(cspBundle, t);
assert.equal(
  cspPresented.navGroups.some((g) => g.id === "salesPartner"),
  false,
);
assert.ok(cspPresented.navGroups.some((g) => g.id === "growthPartners"));
const cspSeller = cspPresented.navGroups.find((g) => g.id === "growthPartners");
assert.ok((cspSeller?.items.length ?? 0) >= 10, "Selgerpanel must expose full seller destinations");
assert.ok(cspSeller?.items.every((i) => i.href.startsWith("/app/sales-partner")));
assert.equal(
  cspSeller?.items.some((i) => i.href === "/partners" || i.href.startsWith("/partners/")),
  false,
);

// Commercial-only: Sales Partner yes, Growth Partners no
const commercialBundle = resolveAppMenuCapabilityBundle(
  emptyCtx({
    salesPartnerAuthorized: true,
    growthPartnersAuthorized: false,
    salesPartnerCommercialAuthorized: true,
  }),
);
const commercialPresented = presentAppNavFromCapabilities(commercialBundle, t);
assert.ok(commercialPresented.navGroups.some((g) => g.id === "salesPartner"));
assert.equal(
  commercialPresented.navGroups.some((g) => g.id === "growthPartners"),
  false,
);

// Program context pathname selection
const growth = buildGrowthPartnersProgram({ authorized: true })!;
const commercial = buildSalesPartnerCommercialProgram({
  organizationId: "org-1",
  mayOperate: true,
  ready: true,
  programId: "p1",
})!;
const snap = buildAppProgramContextSnapshot({
  organizationId: "org-1",
  programs: [growth, commercial],
});
assert.equal(snap.preferredSalesPartnerSurface, "sales_partner_commercial");
assert.equal(
  selectProgramTypeForPathname("/app/sales-partner/sellers", snap.programs),
  "sales_partner_commercial",
);
assert.equal(selectProgramTypeForPathname("/partners", snap.programs), "growth_partners");

// Module cards: entitled only
const cards = buildEntitledModuleEntryCards({
  access: {
    webKind: "unknown_plan",
    webPlan: null,
    bedrift: "licensed",
    salesPartnerCommercial: "licensed",
  },
  growthPartnersAuthorized: true,
});
assert.equal(cards.length, 3);
assert.equal(cards.some((c) => c.id === "growth_partners"), false);

// Dashboard module resolve separates commercial vs growth
const modules = resolveSoftwareModuleAccess({
  bundle: dualBundle,
  salesPartnerCommercialAuthorized: true,
  growthPartnersAuthorized: true,
});
assert.ok(modules.find((m) => m.moduleKey === "sales_partner")?.entitled);
assert.ok(modules.find((m) => m.moduleKey === "growth_partners")?.entitled);

const growthOnlyModules = resolveSoftwareModuleAccess({
  bundle: cspBundle,
  salesPartnerCommercialAuthorized: false,
  growthPartnersAuthorized: true,
});
assert.equal(
  growthOnlyModules.find((m) => m.moduleKey === "sales_partner")?.entitled,
  false,
);
assert.ok(growthOnlyModules.find((m) => m.moduleKey === "growth_partners")?.entitled);

console.log("route-matrix.test.ts: ok");
