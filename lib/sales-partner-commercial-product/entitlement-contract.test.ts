import assert from "node:assert/strict";
import {
  COMMERCIAL_ENTITLEMENT_ACCEPTANCE_MATRIX,
  evaluateCommercialEntitlement,
  SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR,
} from "./entitlement-contract";

assert.equal(SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.moduleAloneGrantsAccess, false);
assert.equal(SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.brandingAssertMustUse, "license_sor");
assert.equal(SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.moduleProjectionMustNotRenameProgramKey, true);
assert.deepEqual(
  [...SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.acceptedStoredProgramKeys],
  ["tenant_commercial", "tenant_sales_partner_program"],
);
assert.ok(
  SALES_PARTNER_COMMERCIAL_ENTITLEMENT_SOR.authoritativeTables.includes(
    "sales_partner_program_licenses",
  ),
);

const moduleAlone = evaluateCommercialEntitlement({
  activeCommercialProgramCount: 0,
  activeCommercialLicenseCount: 0,
  tenantModuleEnabledLicensedCount: 1,
});
assert.equal(moduleAlone.operational, false);
if (!moduleAlone.operational) {
  assert.equal(moduleAlone.reason, "module_alone_insufficient");
}

const paidNoModule = evaluateCommercialEntitlement({
  activeCommercialProgramCount: 1,
  activeCommercialLicenseCount: 1,
  tenantModuleEnabledLicensedCount: 0,
});
assert.equal(paidNoModule.operational, true);
if (paidNoModule.operational) {
  assert.equal(paidNoModule.source, "license_sor");
  assert.equal(paidNoModule.moduleProjectionPresent, false);
}

const paidWithModule = evaluateCommercialEntitlement({
  activeCommercialProgramCount: 1,
  activeCommercialLicenseCount: 1,
  tenantModuleEnabledLicensedCount: 1,
});
assert.equal(paidWithModule.operational, true);
if (paidWithModule.operational) {
  assert.equal(paidWithModule.moduleProjectionPresent, true);
}

const unpaid = evaluateCommercialEntitlement({
  activeCommercialProgramCount: 0,
  activeCommercialLicenseCount: 0,
  tenantModuleEnabledLicensedCount: 0,
});
assert.equal(unpaid.operational, false);

assert.equal(COMMERCIAL_ENTITLEMENT_ACCEPTANCE_MATRIX.length, 8);
assert.equal(
  COMMERCIAL_ENTITLEMENT_ACCEPTANCE_MATRIX.find((r) => r.id === "module_alone")
    ?.mayAccessBranding,
  false,
);

console.log("sales-partner-commercial-product/entitlement-contract.test.ts: ok");
