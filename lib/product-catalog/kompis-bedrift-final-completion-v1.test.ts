/**
 * Kompis Business final completion — targeted module contracts (Agent 7).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { getAppPortalActiveNavId } from "@/lib/app-portal/nav-config";
import { resolveBedriftCapacityOpportunity } from "@/lib/commercial-packages/bedrift-capacity-opportunity";
import { formatBedriftCapacityNote } from "@/lib/commercial-packages/bedrift-commercial-blockers";
import { resolveBedriftNextActions } from "@/lib/commercial-packages/bedrift-role-next-actions";
import { resolvePlatformKompisPageContext } from "@/lib/platform-kompis/page-context";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

assert.equal(FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard, "/app/kompis-bedrift");
assert.equal(getAppPortalActiveNavId("/app/kompis-bedrift/employees"), "kompisBedriftEmployees");
assert.equal(getAppPortalActiveNavId("/app/kompis-bedrift/knowledge"), "kompisBedriftFaq");

const employeesCtx = resolvePlatformKompisPageContext("/app/kompis-bedrift/employees");
assert.equal(employeesCtx.surface, "app");
assert.equal(employeesCtx.pageId, "kompisBedriftEmployees");
assert.equal(employeesCtx.productId, "kompisBedrift");
assert.notEqual(employeesCtx.pageId, "overview");

const knowledgeCtx = resolvePlatformKompisPageContext("/app/kompis-bedrift/knowledge");
assert.equal(knowledgeCtx.pageId, "kompisBedriftFaq");
assert.equal(knowledgeCtx.productId, "kompisBedrift");

const opportunity = resolveBedriftCapacityOpportunity({
  kind: "available",
  employeesActive: 14,
  employeesCapacity: 15,
  employeesAvailable: 1,
  pendingInvitations: 0,
  capacityStatus: "near_capacity",
  planName: "Professional",
  licenseStatus: "active",
  renewalDate: null,
  purchaseCapacityHref: "/app/account/subscription?tab=capacity",
  storeHref: "/app/explore",
});
assert.ok(opportunity);
assert.equal(opportunity?.active, 14);
assert.equal(opportunity?.capacity, 15);
assert.match(opportunity?.href ?? "", /subscription|explore/);

assert.equal(
  resolveBedriftCapacityOpportunity({
    kind: "available",
    employeesActive: 2,
    employeesCapacity: 50,
    employeesAvailable: 48,
    pendingInvitations: null,
    capacityStatus: null,
    planName: null,
    licenseStatus: null,
    renewalDate: null,
    purchaseCapacityHref: null,
    storeHref: null,
  }),
  null,
);

const adminActions = resolveBedriftNextActions({
  userRole: "owner",
  bedriftAccess: "licensed",
  capacityOpportunity: opportunity,
});
assert.ok(adminActions.some((a) => a.action === "ask_kompis"));
assert.ok(adminActions.some((a) => a.titleKey === "bedrift.nextInviteEmployee"));
assert.ok(adminActions.some((a) => a.titleKey === "bedrift.nextExtraSeats"));

const note = formatBedriftCapacityNote({
  capacity: {
    kind: "available",
    employeesActive: 14,
    employeesCapacity: 15,
    employeesAvailable: 1,
    pendingInvitations: 2,
  },
  labels: {
    unavailable: "UNAVAIL",
    unknown: "UNKNOWN",
    line: "{active} of {capacity}",
    activeOnly: "{active} active",
    availableLine: "{available} left",
    pendingInvitationsLine: "{count} pending",
  },
});
assert.match(note, /14 of 15/);
assert.match(note, /1 left/);
assert.match(note, /2 pending/);
assert.ok(!note.includes("—"));

const dash = read("app/app/kompis-bedrift/page.tsx");
assert.match(dash, /AskKompisActionCard/);
assert.match(dash, /resolveBedriftCapacityOpportunity/);
assert.match(dash, /capacityOpportunity/);
assert.match(dash, /storageUnavailable/);

const subnav = read("components/app/kompis-bedrift/KompisBedriftSubnav.tsx");
assert.match(subnav, /LayoutDashboard/);
assert.match(subnav, /Users/);
assert.match(subnav, /\bPackage\b/);
assert.doesNotMatch(subnav, /\bPackages\b/);
assert.match(subnav, /lucide-react/);

const shell = read("components/platform/platform-kompis/PlatformKompisAssistantShell.tsx");
assert.match(shell, /AIPIFY_OPEN_KOMPIS_EVENT/);
assert.match(shell, /detail\?\.query/);

const settings = read("app/app/kompis-bedrift/settings/page.tsx");
assert.match(settings, /settingsCompanyCard/);
assert.match(settings, /accountProfile/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`));
  const walk = (obj: unknown): Record<string, string> | null => {
    if (!obj || typeof obj !== "object") return null;
    const record = obj as Record<string, unknown>;
    if (
      record.bedrift &&
      typeof record.bedrift === "object" &&
      record.bedrift !== null &&
      "dashboardTitle" in (record.bedrift as object)
    ) {
      return record.bedrift as Record<string, string>;
    }
    for (const value of Object.values(record)) {
      const found = walk(value);
      if (found) return found;
    }
    return null;
  };
  const bedrift = walk(portal);
  assert.ok(bedrift, `missing bedrift hub in ${locale}`);
  assert.ok(bedrift.nextAskKompis, locale);
  assert.ok(bedrift.capacityOpportunityBody, locale);
  assert.ok(bedrift.storageUnavailable, locale);
  assert.ok(bedrift.settingsCompanyCard, locale);
}

console.log("kompis-bedrift-final-completion-v1.test.ts: ok");
