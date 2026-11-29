import assert from "node:assert/strict";
import {
  canCustomerReplyOnSupportCase,
  isSupportReplyBlockedStatus,
} from "./reply-gate";

assert.equal(isSupportReplyBlockedStatus("closed"), true);
assert.equal(isSupportReplyBlockedStatus("resolved"), true);
assert.equal(isSupportReplyBlockedStatus("archived"), true);
assert.equal(isSupportReplyBlockedStatus("reopened"), false);
assert.equal(isSupportReplyBlockedStatus("open"), false);

assert.equal(
  canCustomerReplyOnSupportCase({ status: "closed", isHistorical: true }),
  false,
);
assert.equal(
  canCustomerReplyOnSupportCase({ status: "resolved", isHistorical: true }),
  false,
);
assert.equal(
  canCustomerReplyOnSupportCase({ status: "reopened", isHistorical: true }),
  true,
);
assert.equal(
  canCustomerReplyOnSupportCase({ status: "open", isHistorical: false }),
  true,
);
assert.equal(
  canCustomerReplyOnSupportCase({ status: "waiting_for_aipify", isHistorical: false }),
  true,
);

console.log("support reply-gate tests passed");
