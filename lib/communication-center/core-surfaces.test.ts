import assert from "node:assert/strict";
import {
  assertSingleNotificationStore,
  COMMUNICATION_CORE_SURFACES,
  listCommunicationCoreSurfaces,
} from "./core-surfaces";

assert.equal(assertSingleNotificationStore(), true);
assert.ok(listCommunicationCoreSurfaces().length >= 6);

const channels = new Set(COMMUNICATION_CORE_SURFACES.map((s) => s.deliveryChannel));
assert.ok(channels.has("presence_notifications"));
assert.ok(channels.has("voc_feedback"));
assert.ok(channels.has("support_ticket_core"));
assert.ok(channels.has("seller_messages"));
assert.ok(channels.has("email_outbox"));

console.log("core-surfaces.test.ts: ok");
