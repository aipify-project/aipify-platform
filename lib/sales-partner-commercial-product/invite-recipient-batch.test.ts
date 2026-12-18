import assert from "node:assert/strict";
import {
  collectInviteRecipients,
  isInviteEmailShape,
  SELLER_INVITE_BATCH_MAX,
} from "./invite-recipient-batch";
import { resolveInviteCapacityWarning } from "./invite-capacity-warning";

assert.equal(isInviteEmailShape("seller@company.example"), true);
assert.equal(isInviteEmailShape("not-an-email"), false);

const parsed = collectInviteRecipients({
  recipients: [
    { email: "One@Company.Example", full_name: "One" },
    { email: "one@company.example", full_name: "Dup" },
    { email: "bad", full_name: "Bad" },
  ],
  pasted: "Two <two@company.example>\nthree@company.example, four@company.example",
});

assert.deepEqual(
  parsed.recipients.map((r) => r.email),
  ["one@company.example", "two@company.example", "three@company.example", "four@company.example"],
);
assert.equal(parsed.recipients[1]?.fullName, "Two");
assert.deepEqual(parsed.duplicates, ["one@company.example"]);
assert.deepEqual(parsed.invalid, ["bad"]);
assert.ok(parsed.recipients.length <= SELLER_INVITE_BATCH_MAX);

const overSeats = collectInviteRecipients({
  recipients: Array.from({ length: 8 }, (_, i) => ({
    email: `seller${i}@company.example`,
  })),
});
assert.equal(overSeats.recipients.length, 8);

const info = resolveInviteCapacityWarning({
  activeSellerCount: 8,
  maxActiveSellers: 10,
  recipientCount: 3,
});
assert.equal(info.band, "info");
assert.equal(info.remaining, 2);
assert.equal(info.invitationsExceedRemaining, true);

const near = resolveInviteCapacityWarning({
  activeSellerCount: 9,
  maxActiveSellers: 10,
});
assert.equal(near.band, "near");

const full = resolveInviteCapacityWarning({
  activeSellerCount: 10,
  maxActiveSellers: 10,
  recipientCount: 4,
});
assert.equal(full.band, "full");
assert.equal(full.invitationsExceedRemaining, true);

const unknown = resolveInviteCapacityWarning({
  activeSellerCount: null,
  maxActiveSellers: 10,
});
assert.equal(unknown.band, "unknown");
assert.equal(unknown.remaining, null);

console.log("invite-recipient-batch.test.ts: ok");
