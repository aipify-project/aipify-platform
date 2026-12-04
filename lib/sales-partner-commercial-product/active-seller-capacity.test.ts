import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ACTIVE_SELLER_CAPACITY_DEFINITION,
  buildActiveSellerCapacityCounts,
  countActiveSellersFromMemberships,
  preferMembershipSellerCountOverSnapshot,
} from "./active-seller-capacity";

const counted = countActiveSellersFromMemberships([
  { role: "program_owner", status: "active" },
  { role: "program_admin", status: "active" },
  { role: "seller", status: "active" },
  { role: "seller", status: "active" },
  { role: "seller", status: "inactive" },
  { role: "seller", status: "invited" },
]);
assert.equal(counted.activeSellerCount, 2);
assert.equal(counted.activeOwnerAdminCount, 2);
assert.equal(counted.pendingInvitationCount, 1);

const capacity = buildActiveSellerCapacityCounts({
  memberships: [
    { role: "program_owner", status: "active" },
    { role: "seller", status: "active" },
  ],
  maxActiveSellers: 5,
});
assert.equal(capacity.activeSellerCount, 1);
assert.equal(capacity.seatsRemaining, 4);

assert.equal(
  preferMembershipSellerCountOverSnapshot({
    membershipSellerCount: 1,
    snapshotActiveMembershipCount: 3,
  }),
  3,
);
assert.equal(
  preferMembershipSellerCountOverSnapshot({
    membershipSellerCount: 1,
    snapshotActiveMembershipCount: null,
  }),
  1,
);

assert.equal(ACTIVE_SELLER_CAPACITY_DEFINITION.activeSellerRole, "seller");
assert.ok(ACTIVE_SELLER_CAPACITY_DEFINITION.excludedRoles.includes("program_owner"));

const sql = readFileSync(
  join(process.cwd(), ACTIVE_SELLER_CAPACITY_DEFINITION.sqlCandidate),
  "utf8",
);
assert.match(sql, /role = 'seller'/);
assert.match(sql, /definition.*role_seller_active_only/);
assert.match(sql, /Does NOT reinstall Y1/);
assert.match(sql, /PREPARED_ONLY/);

console.log("sales-partner-commercial-product/active-seller-capacity.test.ts: ok");
