import assert from "node:assert/strict";
import { enqueueSystemEmailOutbox, nextSystemEmailRetryAt } from "./system-email-outbox";
import { prepareSharedSystemEmailEvent } from "./shared-system-email-events";

assert.equal(nextSystemEmailRetryAt(0, 0), 60_000);
assert.equal(nextSystemEmailRetryAt(9, 0), null);

const queued = enqueueSystemEmailOutbox(
  prepareSharedSystemEmailEvent({
    event: "support_public_reply",
    locale: "en",
    tenantBrandKey: "tenant",
    recipientRef: "ref-1",
    correlationId: "corr-1",
  }),
);
assert.equal(queued.state, "held");
assert.equal(queued.deliveryAllowed, false);
assert.equal(queued.holdReason, "awaiting_bounded_test_recipient_yes");

console.log("system-email-outbox.test.ts: ok");
