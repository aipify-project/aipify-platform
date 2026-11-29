import assert from "node:assert/strict";
import {
  BRANDING_E2E_SCOPE,
  BRANDING_E2E_TESTWRITE_TOKEN,
  evaluateBrandingE2EReadiness,
} from "./branding-e2e-contract";
import { SALES_PARTNER_BRANDING_WRITES_ACTIVATED } from "./constants";

assert.equal(BRANDING_E2E_TESTWRITE_TOKEN, "YES_AGENT4_V18_PRODUCTION_BRANDING_E2E_TESTWRITE");
assert.equal(BRANDING_E2E_SCOPE.field, "primaryColor");
assert.match(BRANDING_E2E_SCOPE.testPrimaryColor, /^#[0-9A-Fa-f]{6}$/);
assert.equal(SALES_PARTNER_BRANDING_WRITES_ACTIVATED, true);

const blockedLicense = evaluateBrandingE2EReadiness({
  writesEnabled: true,
  appWriterActivated: true,
  commercialModuleOnCount: 0,
  commercialProgramCount: 0,
  commercialLicenseCount: 0,
  hasAuthorizedOwnerSession: false,
});
assert.equal(blockedLicense.ready, false);
if (!blockedLicense.ready) {
  assert.equal(blockedLicense.status, "E2E_BLOCKED");
  assert.equal(blockedLicense.reason, "missing_commercial_license");
}

const blockedSession = evaluateBrandingE2EReadiness({
  writesEnabled: true,
  appWriterActivated: true,
  commercialModuleOnCount: 1,
  commercialProgramCount: 1,
  commercialLicenseCount: 1,
  hasAuthorizedOwnerSession: false,
  beforePrimaryColor: "#7C3AED",
});
assert.equal(blockedSession.ready, false);
if (!blockedSession.ready) {
  assert.equal(blockedSession.reason, "missing_authorized_session");
}

const ready = evaluateBrandingE2EReadiness({
  writesEnabled: true,
  appWriterActivated: true,
  commercialModuleOnCount: 1,
  commercialProgramCount: 1,
  commercialLicenseCount: 1,
  hasAuthorizedOwnerSession: true,
  beforePrimaryColor: "#7C3AED",
});
assert.equal(ready.ready, true);
if (ready.ready) {
  assert.equal(ready.beforePrimaryColor, "#7C3AED");
  assert.equal(ready.plan.field, "primaryColor");
}

console.log("sales-partner-commercial-product/branding-e2e-contract.test.ts: ok");
