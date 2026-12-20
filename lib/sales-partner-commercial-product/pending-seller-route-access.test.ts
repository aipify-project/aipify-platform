import assert from "node:assert/strict";
import {
  isPendingSellerSupportPath,
  pendingSellerOperationalRouteLocked,
  publicSellerAwaitingProgramDecision,
  sellerApplicationVisibleStatusKey,
} from "./pending-seller-route-access";

const pending = {
  partnerStatus: "certification_required",
  organizationId: "org-1",
  customerStatus: "active",
  customerMarkedRemoved: false,
};

assert.equal(sellerApplicationVisibleStatusKey("certification_required"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("registered"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("needs_information"), "needs_information");
assert.equal(sellerApplicationVisibleStatusKey("approved"), "approved");
assert.equal(publicSellerAwaitingProgramDecision(pending), true);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "approved" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "in_academy" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "rejected" }), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/academy", pending), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/help/contact"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/messages"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/links"), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/links", pending), true);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner", pending), false);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "approved" }),
  false,
);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "in_academy" }),
  false,
);

console.log("pending-seller-route-access.test.ts: ok");
