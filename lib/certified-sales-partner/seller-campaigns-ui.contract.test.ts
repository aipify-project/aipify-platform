import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseCspCampaignStats } from "../../components/partners-portal/csp-campaign-stats-client";

function read(path: string): string {
  return readFileSync(path, "utf8");
}

test("campaign stats parser keeps measured zero and rejects a missing payload", () => {
  const parsed = parseCspCampaignStats({
    stats: {
      clicks: 0,
      registrations: 0,
      paidSales: 0,
      registeredSales: 0,
      earnedCommissionByCurrency: {},
      registrationConversion: { numerator: 0, denominator: 0, rate: null, calculable: false },
      paidConversion: { numerator: 0, denominator: 0, rate: null, calculable: false },
      links: [],
    },
  });
  assert.equal(parsed?.clicks, 0);
  assert.equal(parsed?.registrations, 0);
  assert.equal(parseCspCampaignStats({ stats: null }), null);
  assert.equal(parseCspCampaignStats({}), null);
});

test("campaign page keeps the canonical route, four tabs, and Core stats reader", () => {
  const page = read("app/app/sales-partner/links/page.tsx");
  const panel = read("components/partners-portal/CertifiedSalesPartnerLinkPanel.tsx");
  const nav = read("lib/app-portal/canonical-nav/present-from-capabilities.ts");
  assert.match(page, /titleKey: "linksTitle"/);
  assert.match(page, /campaignsTabOverview/);
  assert.match(panel, /tabOverview/);
  assert.match(panel, /useCspCampaignStats/);
  assert.match(read("components/partners-portal/csp-campaign-stats-client.ts"), /\/api\/certified-sales-partner\/campaign-stats/);
  assert.match(panel, /labels\.productUnknown/);
  assert.match(panel, /storedProductKey\?\.trim\(\)/);
  assert.match(panel, /productKey\.trim\(\)/);
  assert.doesNotMatch(panel, /existing: \[\]/);
  assert.match(nav, /approvedSeller\.campaignsNav/);
  assert.doesNotMatch(read("locales/en/customer-app/portalStructure.json"), /"salesPartnerLinks": "Campaigns"/);
  assert.match(panel, /copy\.periodLabel/);
  assert.match(panel, /copy\.filterAny/);
  assert.match(panel, /\{ id: "all", label: copy\.filterAny \}/);
});
