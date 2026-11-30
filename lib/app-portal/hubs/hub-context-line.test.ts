import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  formatHubContextLine,
  localizeHubLicenseStatus,
} from "@/lib/app-portal/hubs/hub-context-line";

const labels = {
  orgFallback: "Din organisasjon",
  licenseStatus: {
    active: "Aktiv",
    lifetime: "Livstid",
    paused: "Pause",
    suspended: "Suspendert",
    cancelled: "Kansellert",
    expired: "Utløpt",
    unknown: "Status ukjent",
  },
};

assert.equal(localizeHubLicenseStatus("active", labels.licenseStatus), "Aktiv");
assert.equal(localizeHubLicenseStatus("lifetime", labels.licenseStatus), "Livstid");
assert.equal(localizeHubLicenseStatus("weird_code", labels.licenseStatus), "Status ukjent");
assert.equal(
  formatHubContextLine(labels, {
    organizationName: "Acme",
    planLabel: "Business",
    licenseStatusLabel: "active",
    userRole: null,
  }),
  "Acme · Business · Aktiv",
);
assert.doesNotMatch(
  formatHubContextLine(labels, {
    organizationName: null,
    planLabel: null,
    licenseStatusLabel: "active",
    userRole: null,
  }),
  /\bactive\b/,
);

const noDesign = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"),
);
const designDesc = noDesign.portalStructure.productHubs.web.designStudioDescription as string;
assert.match(designDesc, /Kompis Web/);
assert.doesNotMatch(designDesc, /Buddy Web/);

console.log("hub-context-line.test.ts: ok");
