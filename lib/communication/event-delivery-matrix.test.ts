import assert from "node:assert/strict";
import {
  assertEventDeliveryOutboundDisarmed,
  buildEventDeliveryMatrix,
  EVENT_DELIVERY_MATRIX_VERSION,
} from "./event-delivery-matrix";
import {
  DOMAIN_EVENT_INTENT_BRIDGE_VERSION,
  prepareDomainEventIntent,
} from "./domain-event-intent-bridge";

const matrix = buildEventDeliveryMatrix();
assert.equal(matrix.version, EVENT_DELIVERY_MATRIX_VERSION);
assert.equal(matrix.outboundArmed, false);
assert.equal(matrix.newsletterScheduleActivated, false);
assert.ok(matrix.summary.total >= 20);
assert.equal(
  matrix.summary.total,
  matrix.summary.wired +
    matrix.summary.prepared +
    matrix.summary.peerBlocked +
    matrix.summary.missingTemplate,
);
assert.ok(matrix.rows.every((r) => r.outboundArmed === false));
assert.ok(matrix.rows.some((r) => r.eventKey === "newsletter.twice_monthly"));
assert.equal(assertEventDeliveryOutboundDisarmed(), true);

const bridgeOk = prepareDomainEventIntent({
  eventKind: "booking.confirmation",
  eventId: "evt-test-1",
  recipientRef: "org-test",
  channel: "platform",
  templateVersion: "v1",
});
assert.equal(DOMAIN_EVENT_INTENT_BRIDGE_VERSION, "1.0.0");
assert.equal(bridgeOk.ok, true);
if (bridgeOk.ok) {
  assert.equal(bridgeOk.outboundArmed, false);
  assert.equal(bridgeOk.pending, true);
  assert.ok(bridgeOk.dedupeKey.includes("evt-test-1"));
}

const cancelled = prepareDomainEventIntent({
  eventKind: "booking.reminder",
  eventId: "evt-cancel",
  recipientRef: "guest-1",
  channel: "email",
  templateVersion: "v1",
  cancelledOrSuperseded: true,
});
assert.equal(cancelled.ok, false);
assert.equal(cancelled.outboundArmed, false);

console.log("communication/event-delivery-matrix.test.ts: ok");
