import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workspaceDashboardModuleTitle } from "./module-title";

const labels = {
  moduleKompisWeb: "Kompis Web",
  moduleKompisBedrift: "Kompis Bedrift",
  moduleSalesPartner: "Sales Partner",
  moduleGrowthPartners: "Seller panel",
  notAvailable: "Not available",
};

assert.equal(workspaceDashboardModuleTitle("website_kompis", labels), "Kompis Web");
assert.equal(workspaceDashboardModuleTitle("kompis_web", labels), "Kompis Web");
assert.equal(workspaceDashboardModuleTitle("kompis_web_extra_domain", labels), "Kompis Web");
assert.equal(workspaceDashboardModuleTitle("kompis_bedrift", labels), "Kompis Bedrift");
assert.equal(workspaceDashboardModuleTitle("kompis_bedrift_extra_employee", labels), "Kompis Bedrift");
assert.equal(workspaceDashboardModuleTitle("sales_partner_commercial", labels), "Sales Partner");
assert.equal(workspaceDashboardModuleTitle("unknown_module", labels), "Not available");
assert.equal(workspaceDashboardModuleTitle("", labels), "Not available");

const panel = readFileSync("components/app/workspace-dashboard/WorkspaceDashboardPanel.tsx", "utf8");
assert.match(panel, /workspaceDashboardModuleTitle/);
assert.doesNotMatch(panel, /return moduleKey;/);

const labelsSrc = readFileSync("lib/app-workspace-dashboard/labels.ts", "utf8");
assert.match(labelsSrc, /shell\.appGrowth\.openSalesPartner/);
assert.match(labelsSrc, /shell\.appGrowth\.salesPartnerSummaryDescription/);
assert.doesNotMatch(labelsSrc, /workspaceDashboard\.openPartner/);

for (const locale of ["en", "no", "sv", "da", "es", "pl", "uk"] as const) {
  const shell = JSON.parse(readFileSync(`locales/${locale}/shell.json`, "utf8"));
  assert.equal(typeof shell.appGrowth.openSalesPartner, "string");
  assert.equal(typeof shell.appGrowth.salesPartnerSummaryDescription, "string");
  assert.doesNotMatch(shell.appGrowth.openSalesPartner, /partner portal|partnerportal/i);
  assert.doesNotMatch(shell.appGrowth.salesPartnerSummaryDescription, /partner portal|partnerportal/i);
}

console.log("workspace-dashboard-module-title.test.ts: ok");
