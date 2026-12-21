import assert from "node:assert/strict";
import {
  isOpenSupportStatus,
  customer360PersonalSellerStatusKey,
  mapScopeStatusLabel,
  unavailableMembershipSummary,
  unavailableProductScope,
  unavailablePersonalSellerScope,
  unavailableSalesScope,
} from "./customer-360-scope";

assert.equal(isOpenSupportStatus("open"), true);
assert.equal(isOpenSupportStatus("resolved"), false);
assert.equal(mapScopeStatusLabel("active", { active: "Active" }, "Not available"), "Active");
assert.equal(mapScopeStatusLabel("mystery", { active: "Active" }, "Not available"), "Not available");
assert.equal(unavailableMembershipSummary().registeredCount, null);
assert.equal(unavailableMembershipSummary().readState, "unavailable");
assert.equal(unavailableSalesScope().readState, "unavailable");
assert.equal(unavailableSalesScope().acquisitionCount, null);
assert.deepEqual(unavailableProductScope().moduleGrants, []);
assert.equal(unavailablePersonalSellerScope().readState, "unavailable");
assert.equal(unavailablePersonalSellerScope().applicationReference, null);
assert.equal(customer360PersonalSellerStatusKey("certification_required", "pending"), "pending");
assert.equal(customer360PersonalSellerStatusKey("registered", "pending"), "registered");
assert.equal(customer360PersonalSellerStatusKey("under_review", null), "under_review");
assert.equal(customer360PersonalSellerStatusKey("needs_information", "pending"), "needs_information");
assert.equal(customer360PersonalSellerStatusKey("pending", "pending"), "pending");
assert.equal(customer360PersonalSellerStatusKey("approved", "pending"), "certification_required");
assert.equal(customer360PersonalSellerStatusKey("in_academy", "pending"), "certification_required");
assert.equal(customer360PersonalSellerStatusKey("approved", "passed"), "approved");
assert.equal(customer360PersonalSellerStatusKey("approved", null), "approved");
assert.equal(customer360PersonalSellerStatusKey("rejected", "pending"), "rejected");

console.log("customer-360-scope.test.ts: ok");
