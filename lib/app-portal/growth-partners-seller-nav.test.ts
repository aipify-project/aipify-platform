/**
 * V5 — native Selgerpanel destinations + /partners soft-redirect contract.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GROWTH_PARTNERS_SELLER_NAV,
  GROWTH_PARTNERS_SELLER_NAV_IDS,
  isPartnersPathExemptFromAppRedirect,
} from "./growth-partners-seller-nav";
import { mapPartnersHrefToAppHost } from "@/lib/sales-partner-app-migration/phase-c-shared-surfaces";
import { presentAppNavFromCapabilities } from "@/lib/app-portal/canonical-nav/present-from-capabilities";
import { resolveAppMenuCapabilityBundle } from "@/lib/core/app-menu-capability/resolve";
import {
  getAppPortalActiveNavId,
  resolveActiveNavIdFromPresentedGroups,
} from "@/lib/app-portal/nav-config";

const t = (key: string) => key;

assert.ok(GROWTH_PARTNERS_SELLER_NAV.length >= 15);
assert.equal(GROWTH_PARTNERS_SELLER_NAV_IDS.includes("growthPartnersProfile"), false);
assert.equal(GROWTH_PARTNERS_SELLER_NAV[0]?.id, "growthPartnersHome");
assert.equal(GROWTH_PARTNERS_SELLER_NAV[0]?.href, "/app/sales-partner");
assert.ok(GROWTH_PARTNERS_SELLER_NAV.every((i) => i.href.startsWith("/app/sales-partner")));
assert.ok(!GROWTH_PARTNERS_SELLER_NAV.some((i) => i.href.includes("/partners")));
assert.equal(GROWTH_PARTNERS_SELLER_NAV_IDS.includes("growthPartnersAcademy"), true);
assert.equal(GROWTH_PARTNERS_SELLER_NAV_IDS.includes("growthPartnersTools"), true);
assert.equal(GROWTH_PARTNERS_SELLER_NAV_IDS.includes("growthPartnersMessages"), true);
assert.equal(getAppPortalActiveNavId("/app/sales-partner/tools"), "growthPartnersTools");
assert.equal(getAppPortalActiveNavId("/app/sales-partner/messages"), "growthPartnersMessages");

assert.equal(isPartnersPathExemptFromAppRedirect("/partners/academy/verify/abc"), true);
assert.equal(isPartnersPathExemptFromAppRedirect("/partners/workforce-scheduling"), true);
assert.equal(isPartnersPathExemptFromAppRedirect("/partners"), false);
assert.equal(isPartnersPathExemptFromAppRedirect("/partners/academy/training"), false);

assert.equal(mapPartnersHrefToAppHost("/partners"), "/app/sales-partner");
assert.equal(mapPartnersHrefToAppHost("/partners/academy"), "/app/sales-partner/academy");
assert.equal(mapPartnersHrefToAppHost("/partners/academy/training"), "/app/sales-partner/academy");

const layout = readFileSync(join(process.cwd(), "app/partners/layout.tsx"), "utf8");
assert.match(layout, /mapPartnersHrefToAppHost/);
assert.match(layout, /isPartnersPathExemptFromAppRedirect/);
assert.match(layout, /redirect\(appHref\)/);

const cspBundle = resolveAppMenuCapabilityBundle({
  organizationId: "org-1",
  userId: "user-1",
  role: "organization_owner",
  featureEnabled: new Map(),
  permissionGranted: new Map(),
  activePackKeys: new Set(),
  pendingPackKeys: new Set(),
  revokedPackKeys: new Set(),
  activeModuleKeys: new Set(),
  salesPartnerAuthorized: true,
  growthPartnersAuthorized: true,
  salesPartnerCommercialAuthorized: false,
});
const presented = presentAppNavFromCapabilities(cspBundle, t, {
  growthPartnersAuthorized: true,
  salesPartnerCommercialAuthorized: false,
});
const seller = presented.navGroups.find((g) => g.id === "growthPartners");
assert.ok(seller);
assert.ok(seller!.items.length >= 10);
assert.ok(seller!.items.every((i) => i.href.startsWith("/app/sales-partner")));
assert.equal(
  seller!.items.find((i) => i.id === "growthPartnersLeads")?.label,
  "customerApp.salesPartnerCommercial.approvedSeller.leadsTitle",
);
assert.equal(
  seller!.items.find((i) => i.id === "growthPartnersLinks")?.label,
  "customerApp.salesPartnerCommercial.approvedSeller.campaignsNav",
);
assert.equal(
  presented.navGroups.some((g) => g.id === "salesPartner"),
  false,
);

assert.equal(getAppPortalActiveNavId("/app/sales-partner/academy"), "growthPartnersAcademy");
assert.equal(getAppPortalActiveNavId("/app/sales-partner/links"), "growthPartnersLinks");
assert.equal(
  resolveActiveNavIdFromPresentedGroups(
    "/app/sales-partner",
    presented.navGroups,
    "salesPartnerOverview",
  ),
  "growthPartnersHome",
);

const pendingPresented = presentAppNavFromCapabilities(cspBundle, t, {
  salesPartnerAuthorized: false,
  growthPartnersAuthorized: false,
  pendingSellerApplication: true,
});
const pendingSeller = pendingPresented.navGroups.find((g) => g.id === "growthPartners");
assert.ok(pendingSeller);
assert.deepEqual(
  pendingSeller!.items.map((item) => item.id),
  ["growthPartnersHome", "growthPartnersTools"],
);
assert.equal(pendingSeller!.items[0]?.label, "customerApp.portalStructure.sellerApplication.navPending");
assert.equal(
  pendingSeller!.items[1]?.label,
  "customerApp.salesPartnerCommercial.approvedSeller.toolsTitle",
);
assert.equal(
  pendingPresented.navGroups.some((g) => g.id === "salesPartner"),
  false,
);

const dualRolePending = presentAppNavFromCapabilities(
  {
    ...cspBundle,
    salesPartnerCommercialAuthorized: true,
    merchantSellerAuthorized: true,
  },
  t,
  {
    salesPartnerAuthorized: true,
    growthPartnersAuthorized: false,
    salesPartnerCommercialAuthorized: true,
    merchantSellerAuthorized: true,
    pendingSellerApplication: true,
  },
);
assert.equal(dualRolePending.navGroups.some((g) => g.id === "salesPartner"), true);
assert.deepEqual(
  dualRolePending.navGroups.find((g) => g.id === "growthPartners")?.items.map((item) => item.id),
  ["growthPartnersHome", "growthPartnersTools"],
);
assert.equal(dualRolePending.navGroups.some((g) => g.id === "merchantSeller"), true);

console.log("growth-partners-seller-nav.test.ts: ok");
