import assert from "node:assert/strict";
import { assertCustomerReplyAllowed, isCustomerReplyBlockedStatus } from "./closed-ticket-customer-reply";

assert.equal(isCustomerReplyBlockedStatus("closed"), true);
assert.equal(isCustomerReplyBlockedStatus("archived"), true);
assert.equal(isCustomerReplyBlockedStatus("open"), false);
assert.equal(isCustomerReplyBlockedStatus("waiting_for_aipify"), false);
assert.equal(assertCustomerReplyAllowed("closed").ok, false);
assert.equal(assertCustomerReplyAllowed("reopened").ok, true);

console.log("closed-ticket-customer-reply.test.ts: ok");
