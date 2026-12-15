import assert from "node:assert/strict";
import {
  DOMAIN_AUTOMATION_HANDLERS,
  assertAllAutomationHandlersDisarmed,
  listDomainAutomationHandlers,
} from "./domain-automation-registry";
import { decideOperationalAlertRate } from "./operational-monitoring/rate-controls";
import { consumeBookingCommunicationHandoff } from "./booking-intent-consumer";
import { BOOKING_OPS_EVENT_VERSION } from "@/lib/appointment-booking-engine/v2/ops-events";

assert.ok(DOMAIN_AUTOMATION_HANDLERS.length >= 10);
assert.equal(assertAllAutomationHandlersDisarmed(), true);
assert.ok(listDomainAutomationHandlers("A1").every((h) => h.producer === "A1"));
assert.ok(listDomainAutomationHandlers("A5").some((h) => h.eventKind === "booking.reminder"));

const rateOk = decideOperationalAlertRate({
  eventKey: "integration_failure",
  recordRef: "ref-1",
  severity: "warning",
  recentCountInWindow: 0,
  lastEmittedAtIso: null,
});
assert.equal(rateOk.ok, true);

const rateCd = decideOperationalAlertRate({
  eventKey: "integration_failure",
  recordRef: "ref-1",
  severity: "warning",
  recentCountInWindow: 0,
  lastEmittedAtIso: new Date().toISOString(),
});
assert.equal(rateCd.ok, false);
if (!rateCd.ok) assert.equal(rateCd.reason, "cooldown_active");

const booking = consumeBookingCommunicationHandoff({
  tenantId: "tenant-demo",
  opsEvents: [
    {
      version: BOOKING_OPS_EVENT_VERSION,
      kind: "reservation_cancelled",
      tenantId: "tenant-demo",
      correlationId: "corr-1",
      idempotencyKey: "ops-cancel-1",
      occurredAtIso: new Date().toISOString(),
      alertSendArmed: false,
      payload: { reservationId: "r1" },
    },
  ],
  reminderIntents: [
    {
      intentId: "i1",
      tenantId: "tenant-demo",
      reservationId: "r1",
      channelHint: "email",
      scheduledForIso: new Date().toISOString(),
      sendArmed: false,
      idempotencyKey: "rem-1",
    },
  ],
});
assert.equal(booking.ok, true);
if (booking.ok) {
  assert.ok(booking.suppressedObsolete >= 1);
  assert.ok(booking.intents.every((i) => i.outboundSendArmed === false));
}

console.log("communication/domain-automation-registry.test.ts: ok");
