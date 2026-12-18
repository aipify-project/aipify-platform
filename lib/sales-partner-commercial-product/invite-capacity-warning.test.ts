import assert from "node:assert/strict";
import { resolveInviteCapacityWarning } from "./invite-capacity-warning";

assert.deepEqual(
  resolveInviteCapacityWarning({
    activeSellerCount: null,
    maxActiveSellers: 10,
    recipientCount: 3,
  }).band,
  "unknown",
);

assert.equal(
  resolveInviteCapacityWarning({
    activeSellerCount: 7,
    maxActiveSellers: 10,
  }).band,
  "ok",
);

assert.equal(
  resolveInviteCapacityWarning({
    activeSellerCount: 8,
    maxActiveSellers: 10,
  }).band,
  "info",
);

assert.equal(
  resolveInviteCapacityWarning({
    activeSellerCount: 9,
    maxActiveSellers: 10,
  }).band,
  "near",
);

const full = resolveInviteCapacityWarning({
  activeSellerCount: 10,
  maxActiveSellers: 10,
  recipientCount: 4,
});
assert.equal(full.band, "full");
assert.equal(full.invitationsExceedRemaining, true);
assert.equal(full.remaining, 0);

const over = resolveInviteCapacityWarning({
  activeSellerCount: 8,
  maxActiveSellers: 10,
  recipientCount: 3,
});
assert.equal(over.invitationsExceedRemaining, true);

console.log("invite-capacity-warning.test.ts: ok");
