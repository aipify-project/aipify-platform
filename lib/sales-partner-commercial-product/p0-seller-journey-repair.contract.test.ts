import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GROWTH_PARTNER_APP_ROUTE } from "@/lib/growth-partner-signup/constants";
import { isSellerAppSurface } from "@/lib/tenant/resolve-app-layout-branch";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

assert.equal(GROWTH_PARTNER_APP_ROUTE, "/app/sales-partner");
assert.equal(isSellerAppSurface("/app/notifications"), true);
assert.equal(isSellerAppSurface("/app/support/requests"), true);

const overview = read("app/app/sales-partner/page.tsx");
assert.doesNotMatch(overview, /PartnersHome/);
assert.doesNotMatch(overview, /@\/app\/partners\/page/);
assert.match(overview, /SellerApplicationStatusPanel/);
assert.match(overview, /SalesPartnerGrowWithAipifyPanel/);

const salesLayout = read("app/app/sales-partner/layout.tsx");
assert.match(salesLayout, /CspSalesPartnerAppShell/);
assert.match(salesLayout, /pathname !== "\/app\/sales-partner"/);

const appLayout = read("app/app/layout.tsx");
assert.match(appLayout, /cancelledSellerStatusVisible \|\| academyLearnerAllowed/);
assert.doesNotMatch(appLayout, /bg-\[#F7F6F3\]/);

const partnersLayout = read("app/partners/layout.tsx");
assert.match(partnersLayout, /next=\/app\/sales-partner/);
assert.doesNotMatch(partnersLayout, /next=\/partners"/);

const bank = read("components/partners-portal/CertifiedSalesPartnerBankPanel.tsx");
assert.doesNotMatch(bank, /#F7F6F3/);
const training = read("components/partners-portal/CertifiedSalesPartnerTrainingClient.tsx");
assert.doesNotMatch(training, /bg-\[#F7F6F3\]/);

const profile = read("components/app/account-profile/AppCustomerProfilePanel.tsx");
assert.match(profile, /customerBillingLinksVisible/);
assert.match(profile, /activeTab === "payout"/);

const growthLayout = read("app/app/growth-partner/layout.tsx");
assert.match(growthLayout, /mapGrowthPartnerPathToSellerPanel/);

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"]) {
  const portal = JSON.parse(read(`locales/${locale}/customer-app/portalStructure.json`)) as {
    portalStructure: {
      sellerApplication: Record<string, string>;
      accountProfile: Record<string, string>;
    };
  };
  assert.ok(portal.portalStructure.sellerApplication.productsCta);
  assert.ok(portal.portalStructure.sellerApplication.nextProducts);
  assert.match(
    portal.portalStructure.accountProfile.payoutBody,
    /commission|provisjon|provision|prowizj|комісі|comision/i,
  );
}

console.log("p0-seller-journey-repair.contract.test.ts: ok");
