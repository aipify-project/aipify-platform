import assert from "node:assert/strict";
import {
  allowedLifecycleActions,
  parsePlatformCustomerLifecycleWriteInput,
} from "./customer-lifecycle-actions";

assert.deepEqual(allowedLifecycleActions("active"), ["suspend", "close", "archive"]);
assert.deepEqual(allowedLifecycleActions("suspended"), ["reactivate", "close", "archive"]);
assert.deepEqual(allowedLifecycleActions("paused"), ["suspend", "close", "archive"]);
assert.deepEqual(allowedLifecycleActions("archived"), ["restore"]);

assert.equal(
  parsePlatformCustomerLifecycleWriteInput("not-a-uuid", {
    action: "suspend",
    reason: "Administrative pause",
    confirmation: true,
  }).ok,
  false,
);

assert.equal(
  parsePlatformCustomerLifecycleWriteInput("11111111-1111-4111-8111-111111111111", {
    action: "suspend",
    reason: "short",
    confirmation: true,
  }).ok,
  false,
);

assert.equal(
  parsePlatformCustomerLifecycleWriteInput("11111111-1111-4111-8111-111111111111", {
    action: "suspend",
    reason: "Administrative pause requested",
    confirmation: false,
  }).ok,
  false,
);

const parsed = parsePlatformCustomerLifecycleWriteInput("11111111-1111-4111-8111-111111111111", {
  action: "suspend",
  reason: "Administrative pause requested",
  confirmation: true,
});
assert.equal(parsed.ok, true);

console.log("customer-lifecycle-actions.test.ts: ok");
