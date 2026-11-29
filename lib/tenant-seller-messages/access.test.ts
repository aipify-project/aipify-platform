import assert from "node:assert/strict";
import {
  assertSellerMayAccessProgramThread,
  assertTenantAdminMayMessageSellers,
} from "./access";

const adminOk = assertTenantAdminMayMessageSellers({
  operatorTenantId: "t1",
  programOwnerTenantId: "t1",
  programId: "p1",
  programKind: "tenant_commercial",
  sellerUserIds: ["s1"],
  activeMembershipSellerIds: ["s1", "s2"],
});
assert.equal(adminOk.ok, true);
assert.equal(
  assertTenantAdminMayMessageSellers({
    operatorTenantId: "t1",
    programOwnerTenantId: "t2",
    programId: "p1",
    programKind: "tenant_commercial",
    sellerUserIds: ["s1"],
    activeMembershipSellerIds: ["s1"],
  }).ok,
  false,
);
assert.equal(
  assertTenantAdminMayMessageSellers({
    operatorTenantId: "t1",
    programOwnerTenantId: "t1",
    programId: "p1",
    programKind: "aipify_certified_free",
    sellerUserIds: ["s1"],
    activeMembershipSellerIds: ["s1"],
  }).ok,
  false,
);

assert.equal(
  assertSellerMayAccessProgramThread({
    sellerUserId: "s1",
    programId: "p1",
    membershipProgramId: "p1",
    membershipStatus: "active",
    membershipSellerUserId: "s1",
  }).ok,
  true,
);
assert.equal(
  assertSellerMayAccessProgramThread({
    sellerUserId: "s1",
    programId: "p1",
    membershipProgramId: "p2",
    membershipStatus: "active",
    membershipSellerUserId: "s1",
  }).ok,
  false,
);

assert.equal(
  assertTenantAdminMayMessageSellers({
    operatorTenantId: "t1",
    programOwnerTenantId: "t1",
    programId: "p1",
    programKind: "tenant_commercial",
    sellerUserIds: ["s1", "s-other"],
    activeMembershipSellerIds: ["s1"],
  }).ok,
  false,
);
assert.equal(
  assertTenantAdminMayMessageSellers({
    operatorTenantId: "t1",
    programOwnerTenantId: "t1",
    programId: "p1",
    programKind: "tenant_commercial",
    sellerUserIds: ["s1"],
    activeMembershipSellerIds: ["s1"],
    massSend: true,
  }).ok,
  false,
);
assert.equal(
  assertSellerMayAccessProgramThread({
    sellerUserId: "s1",
    programId: "p1",
    membershipProgramId: "p1",
    membershipStatus: "inactive",
    membershipSellerUserId: "s1",
  }).ok,
  false,
);

console.log("tenant-seller-messages/access.test.ts: ok");
