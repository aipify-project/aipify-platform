import assert from "node:assert/strict";
import { assertTenantSellerBroadcastScope } from "./tenant-seller-broadcast";

const base = {
  operatorTenantId: "tenant-1",
  targetTenantId: "tenant-1",
  programId: "program-1",
  audience: "own_authorized_sellers",
  ledgerPlane: "tenant_commercial" as const,
  sellerIds: ["s1"],
  authorizedSellerIds: ["s1", "s2"],
};

assert.equal(assertTenantSellerBroadcastScope(base).ok, true);
assert.equal(assertTenantSellerBroadcastScope({ ...base, targetTenantId: "other" }).ok, false);
assert.equal(
  assertTenantSellerBroadcastScope({ ...base, audience: "sellers_and_app_customers" }).ok,
  false,
);
assert.equal(assertTenantSellerBroadcastScope({ ...base, audience: "sellers" }).ok, false);
assert.equal(assertTenantSellerBroadcastScope({ ...base, ledgerPlane: "csp_aipify" }).ok, false);
assert.equal(assertTenantSellerBroadcastScope({ ...base, sellerIds: ["s9"] }).ok, false);
assert.equal(assertTenantSellerBroadcastScope({ ...base, massSend: true }).ok, false);
assert.equal(assertTenantSellerBroadcastScope({ ...base, email: true }).ok, false);

console.log("tenant-seller-broadcast.test.ts: ok");
