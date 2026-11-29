import assert from "node:assert/strict";
import { isAnnouncementDelivered, parseAnnouncementDeliveryState } from "./delivery-lifecycle";

assert.equal(parseAnnouncementDeliveryState("recorded"), "recorded");
assert.equal(parseAnnouncementDeliveryState("delivered"), "delivered");
assert.equal(parseAnnouncementDeliveryState("read"), "read");
assert.equal(parseAnnouncementDeliveryState("unknown"), "unknown");
assert.equal(parseAnnouncementDeliveryState("sent"), "unknown");
assert.equal(parseAnnouncementDeliveryState(null), "unknown");
assert.equal(parseAnnouncementDeliveryState(""), "unknown");
assert.equal(isAnnouncementDelivered("recorded"), false);
assert.equal(isAnnouncementDelivered("delivered"), true);
assert.equal(isAnnouncementDelivered("read"), true);
assert.equal(isAnnouncementDelivered("unknown"), false);

console.log("delivery-lifecycle.test.ts: ok");
