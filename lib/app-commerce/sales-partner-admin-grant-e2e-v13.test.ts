import assert from "node:assert/strict";
import {
  prepareSalesPartnerAdminGrantE2eV13,
  SP_ADMIN_GRANT_E2E_V13,
} from "./sales-partner-admin-grant-e2e-v13";
import { ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED } from "./admin-commercial-provisioning";

assert.equal(SP_ADMIN_GRANT_E2E_V13.executeEnabled, false);
assert.equal(ADMIN_COMMERCIAL_PROVISION_EXECUTE_ENABLED, false);
assert.equal(SP_ADMIN_GRANT_E2E_V13.capacity, 10);
assert.equal(SP_ADMIN_GRANT_E2E_V13.starterRequirement.maxActiveSellers, 10);
assert.equal(SP_ADMIN_GRANT_E2E_V13.starterRequirement.priceAmountMajorNokExVat, 499);
assert.equal(SP_ADMIN_GRANT_E2E_V13.idempotencyKey, "sp-admin-grant-e2e-v6-0101");

const prepared = prepareSalesPartnerAdminGrantE2eV13();
if ("ok" in prepared) {
  throw new Error(prepared.error);
}
const plan = prepared;
assert.equal(plan.mode, "prepare");
assert.equal(plan.dryRun, true);
assert.equal(plan.executeEnabled, false);
assert.equal(plan.createsStripeArtifacts, false);
assert.equal(plan.createsRevenue, false);
assert.equal(plan.productKey, "sales_partner_commercial");
assert.equal(plan.organizationId, "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0101");
assert.equal(plan.capacity, 10);
assert.ok(plan.executeBlockedReasons.length > 0);

console.log("sales-partner-admin-grant-e2e-v13.test.ts: ok");
