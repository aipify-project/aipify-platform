import assert from "node:assert/strict";
import {
  isOpenSupportStatus,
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

console.log("customer-360-scope.test.ts: ok");
