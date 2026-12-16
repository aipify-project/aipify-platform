/**
 * Agent 5 Operational Foundation V2 — booking + F2 fixtures + A3/A4 interop.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { WEBSITE_PAGE_STUDIO_SCHEMA_VERSION } from "@/lib/website-page-studio";
import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_DURABLE_SAFETY_VERIFIED,
  BOOKING_ENGINE_CONTRACT_VERSION,
  buildBookingA3CommunicationHandoff,
  buildBookingOpsEvent,
  buildBookingWebsiteEmbedHandoff,
  createBookingStore,
  holdBooking,
  previewA5BookingRegistryContribution,
  projectReservationToCalendarEvent,
  runF2BookingBoundaryFixture,
  validateBookingPageStudioInterop,
} from "./index";

test("booking V2 durable overlap verified; activation still disabled", () => {
  assert.equal(BOOKING_ENGINE_CONTRACT_VERSION, "2.0.0");
  assert.equal(BOOKING_DURABLE_SAFETY_VERIFIED, true);
  assert.equal(BOOKING_ACTIVATION_ENABLED, false);
});

test("F2 booking boundary fixture passes without Production claims", () => {
  const report = runF2BookingBoundaryFixture();
  assert.equal(report.environment, "fixture_memory");
  assert.equal(report.runtimeEvidence, false);
  assert.equal(report.productionClaim, false);
  assert.deepEqual(
    Object.entries(report.steps).filter(([, v]) => !v),
    [],
    JSON.stringify(report.notes),
  );
});

test("A5 booking registry contribution preview is non-blocking", () => {
  const result = previewA5BookingRegistryContribution();
  assert.equal(result.ok, true);
});

test("A4 website embed handoff is link-only and disarmed", () => {
  const handoff = buildBookingWebsiteEmbedHandoff({
    organizationId: "org_fixture",
    bookingPath: "/book",
  });
  assert.equal(handoff.ok, true);
  if (!handoff.ok) return;
  assert.equal(handoff.handoff.embed.liveEmbedArmed, false);
  assert.equal(handoff.handoff.embed.pricesEmbedded, false);
  assert.equal(handoff.handoff.pageStudioSchemaVersion, WEBSITE_PAGE_STUDIO_SCHEMA_VERSION);

  const interop = validateBookingPageStudioInterop({
    expectedOrganizationId: "org_fixture",
    bookingPath: "/book",
    document: {
      organizationId: "org_fixture",
      kind: "booking",
      schemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      aipifyFooterRequired: true,
    },
  });
  assert.equal(interop.ok, true);
  if (interop.ok) {
    assert.equal(interop.liveEmbedArmed, false);
    assert.equal(interop.activationEnabled, false);
  }

  const bad = buildBookingWebsiteEmbedHandoff({
    organizationId: "org_fixture",
    bookingPath: "https://evil.example/book",
  });
  assert.equal(bad.ok, false);
});

test("calendar projection reuses calendar-management event shape", () => {
  const store = createBookingStore("fixture_memory");
  const held = holdBooking({
    store,
    service: {
      serviceId: "svc",
      tenantId: "t1",
      title: "Svc",
      durationMinutes: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      capacity: 1,
      timezone: "UTC",
      paymentRequired: false,
      amountMinor: null,
      currency: "NOK",
    },
    reservationId: "r1",
    staffId: "s1",
    resourceId: null,
    customerRef: "c1",
    startUtcIso: "2026-03-16T10:00:00.000Z",
    timezone: "UTC",
    idempotencyKey: "cal-1",
    correlationId: "cal",
    nowIso: "2026-03-16T09:00:00.000Z",
  });
  assert.equal(held.ok, true);
  if (!held.ok) return;
  const proj = projectReservationToCalendarEvent(held.reservation, {
    title: "Fixture",
  });
  assert.equal(proj.event.event_type, "booking");
  assert.equal(proj.source, "appointment_booking_engine_v2");
});

test("A3 communication handoff forbids armed outbound", () => {
  const ops = buildBookingOpsEvent({
    kind: "reminder_intent",
    tenantId: "t1",
    correlationId: "c1",
    idempotencyKey: "o1",
    occurredAtIso: "2026-03-16T09:00:00.000Z",
  });
  const handoff = buildBookingA3CommunicationHandoff({
    tenantId: "t1",
    opsEvents: [ops],
    reminderIntents: [
      {
        intentId: "rem1",
        tenantId: "t1",
        reservationId: "r1",
        channelHint: "email",
        scheduledForIso: "2026-03-16T09:00:00.000Z",
        sendArmed: false,
        idempotencyKey: "rem1",
      },
    ],
  });
  assert.equal(handoff.ok, true);
  if (handoff.ok) assert.equal(handoff.handoff.outboundSendArmed, false);
});
