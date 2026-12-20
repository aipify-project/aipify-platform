/**
 * APP Kundepanel Premium V3 — home landing, auth default, nav Home row.
 * Does not re-assert Website Kompis frozen hashes (separate frozen contract; do not touch).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KOMPIS_BEDRIFT_FLAT_NAV, KOMPIS_WEB_FLAT_NAV } from "@/lib/app-portal/nav-config";
import { CUSTOMER_PORTAL_ROUTE } from "@/lib/portals/routes";
import { resolvePostLoginPath } from "@/lib/portals/separation";

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), "utf8");

// Auth customers land on APP Home — not Command Center.
assert.equal(resolvePostLoginPath("app.aipify.ai", null), CUSTOMER_PORTAL_ROUTE);
assert.doesNotMatch(read("next.config.ts"), /source:\s*"\/app"[^]*destination:\s*"\/app\/command-center"/);
assert.match(read("components/auth/TwoFactorVerifyForm.tsx"), /defaultDestination = "\/app"/);

// Home is first in both product menus.
assert.equal(KOMPIS_WEB_FLAT_NAV[0]?.id, "appDashboard");
assert.equal(KOMPIS_BEDRIFT_FLAT_NAV[0]?.id, "appDashboard");
assert.equal(KOMPIS_WEB_FLAT_NAV[0]?.href, "/app");

const homePage = read("app/app/page.tsx");
assert.match(homePage, /AppFoundationDashboard/);
assert.match(homePage, /getDashboardProfile/);
assert.match(homePage, /buildWebsiteKompisConnectionAttention/);
assert.match(homePage, /helpHref="\/app\/support\/knowledge"/);
assert.doesNotMatch(homePage, /redirect\(["']\/app\/command-center/);

const home = read("components/app/foundation/AppFoundationDashboard.tsx");
assert.match(home, /quickActionsTitle/);
assert.match(home, /welcomePersonNamed/);
assert.match(home, /productStore/);
assert.match(home, /myProfile/);
assert.match(home, /askKompis/);
assert.match(home, /customerService/);
assert.match(home, /CUSTOMER_CATALOG_ROUTE/);
assert.match(home, /openHelp/);
assert.doesNotMatch(home, /\/app\/software/);
assert.match(home, /attentionItems/);
assert.doesNotMatch(home, /createInvoice|opprett faktura/i);

const invoices = read("app/app/account/invoices/page.tsx");
assert.match(invoices, /subscriptionTabHref\("invoices"\)/);
assert.match(invoices, /redirect/);
assert.doesNotMatch(invoices, /EnterpriseUpgradeInvoiceModal|createInvoiceDraft/);

// Locale keys present for core + es baseline.
for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const dict = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`)) as {
    portalStructure: {
      nav: Record<string, string>;
      foundationDashboard: Record<string, string>;
    };
  };
  assert.ok(dict.portalStructure.nav.appDashboard);
  assert.ok(dict.portalStructure.foundationDashboard.welcomePersonNamed);
  assert.ok(dict.portalStructure.foundationDashboard.openInvoices);
  assert.ok(dict.portalStructure.foundationDashboard.helpTitle);
  assert.ok(dict.portalStructure.foundationDashboard.productStore);
  assert.ok(dict.portalStructure.foundationDashboard.myProfile);
  assert.ok(dict.portalStructure.foundationDashboard.askKompis);
  assert.ok(dict.portalStructure.foundationDashboard.customerService);
  assert.ok(dict.portalStructure.foundationDashboard.pendingOrgLabel);
}

console.log("app-home-premium-v3.test.ts: all assertions passed");
