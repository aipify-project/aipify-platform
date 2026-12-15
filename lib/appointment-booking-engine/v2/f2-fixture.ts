/**
 * F2 contract fixture — booking request → availability → atomic hold →
 * optional verified payment → confirmation → reminder intent → cancel/release.
 * ENVIRONMENT: fixture_memory (not Production / not durable SQL).
 */

import { listAvailabilitySlots } from "./availability";
import { gateBookingAction } from "./orchestration-bridge";
import { buildBookingOpsEvent } from "./ops-events";
import {
  cancelBooking,
  confirmBooking,
  createBookingStore,
  holdBooking,
  holdBookingConcurrentPair,
} from "./reservation";
import type { BookingServiceDefinition, BookingStaffSchedule } from "./types";
import { localWallToUtcIso } from "./time";

export const F2_FIXTURE_ID = "agent5.f2.booking_boundary.v1" as const;

const TENANT = "tenant_fixture_booking_a";

function sampleService(paymentRequired: boolean): BookingServiceDefinition {
  return {
    serviceId: "svc_cut",
    tenantId: TENANT,
    title: "Fixture haircut",
    durationMinutes: 30,
    bufferBeforeMinutes: 5,
    bufferAfterMinutes: 5,
    capacity: 1,
    timezone: "Europe/Oslo",
    paymentRequired,
    amountMinor: paymentRequired ? 5000 : null,
    currency: "NOK",
  };
}

function sampleStaff(): BookingStaffSchedule {
  return {
    staffId: "staff_1",
    tenantId: TENANT,
    timezone: "Europe/Oslo",
    weeklyWindows: [
      { dayOfWeek: 1, startLocal: "09:00", endLocal: "17:00" }, // Monday
      { dayOfWeek: 2, startLocal: "09:00", endLocal: "17:00" },
      { dayOfWeek: 3, startLocal: "09:00", endLocal: "17:00" },
      { dayOfWeek: 4, startLocal: "09:00", endLocal: "17:00" },
      { dayOfWeek: 5, startLocal: "09:00", endLocal: "17:00" },
    ],
    closures: [],
  };
}

/** Europe/Oslo spring-forward day 2026-03-29 — wall 02:00 does not exist. */
export function f2DstSpringForwardSlot(): {
  beforeGapUtc: string;
  afterGapUtc: string;
} {
  const beforeGapUtc = localWallToUtcIso({
    timeZone: "Europe/Oslo",
    year: 2026,
    month: 3,
    day: 29,
    hour: 1,
    minute: 30,
  });
  const afterGapUtc = localWallToUtcIso({
    timeZone: "Europe/Oslo",
    year: 2026,
    month: 3,
    day: 29,
    hour: 3,
    minute: 30,
  });
  return { beforeGapUtc, afterGapUtc };
}

export type F2FixtureReport = {
  fixtureId: typeof F2_FIXTURE_ID;
  environment: "fixture_memory";
  runtimeEvidence: false;
  productionClaim: false;
  steps: Record<string, boolean>;
  notes: string[];
};

export function runF2BookingBoundaryFixture(): F2FixtureReport {
  const notes: string[] = [];
  const steps: Record<string, boolean> = {};
  const serviceFree = sampleService(false);
  const servicePaid = sampleService(true);
  const staff = sampleStaff();
  const store = createBookingStore("fixture_memory");
  const nowIso = "2026-03-16T08:00:00.000Z"; // Monday morning UTC

  const slots = listAvailabilitySlots({
    service: serviceFree,
    staff,
    dayLocal: { year: 2026, month: 3, day: 16 },
    existing: [],
    nowIso,
  });
  steps.availability_slots = slots.length > 0;
  if (!steps.availability_slots) notes.push("no_availability_slots");

  const start = slots[0]?.startUtcIso ?? "2026-03-16T08:00:00.000Z";

  const gate = gateBookingAction({
    actionId: "booking.hold",
    actorId: "user_fixture",
    tenantId: TENANT,
    riskLevel: 1,
    entitlementGranted: true,
    idempotencyKey: "f2-gate-1",
    correlationId: "f2-corr",
  });
  steps.orchestration_gate = gate.ok === true;

  const concurrent = holdBookingConcurrentPair({
    store,
    service: serviceFree,
    a: {
      reservationId: "res_a",
      staffId: staff.staffId,
      resourceId: null,
      customerRef: "cust_a",
      startUtcIso: start,
      timezone: "Europe/Oslo",
      idempotencyKey: "hold-a",
      correlationId: "f2-a",
      nowIso,
    },
    b: {
      reservationId: "res_b",
      staffId: staff.staffId,
      resourceId: null,
      customerRef: "cust_b",
      startUtcIso: start,
      timezone: "Europe/Oslo",
      idempotencyKey: "hold-b",
      correlationId: "f2-b",
      nowIso,
    },
  });
  steps.concurrent_no_double_book =
    concurrent.first.ok === true &&
    concurrent.second.ok === false &&
    concurrent.second.reason === "overlap";

  const confirmed = confirmBooking({
    store,
    reservationId: "res_a",
    nowIso,
  });
  steps.confirm_free =
    confirmed.ok === true &&
    confirmed.reservation.status === "confirmed" &&
    confirmed.payment?.providerPaymentRef === null;

  steps.reminder_intent_disarmed =
    confirmed.ok === true &&
    store.reminders.length === 1 &&
    store.reminders[0]!.sendArmed === false;

  const cancelled = cancelBooking({
    store,
    reservationId: "res_a",
    reason: "customer_request",
    nowIso,
  });
  steps.cancel_release = cancelled.ok === true && cancelled.reservation.status === "cancelled";

  // Paid path with verified payment (still liveChargeExecuted=false via A1).
  const paidStore = createBookingStore("fixture_memory");
  const paidHold = holdBooking({
    store: paidStore,
    service: servicePaid,
    reservationId: "res_paid",
    staffId: staff.staffId,
    resourceId: null,
    customerRef: "cust_p",
    startUtcIso: start,
    timezone: "Europe/Oslo",
    idempotencyKey: "hold-paid",
    correlationId: "f2-paid",
    nowIso,
  });
  const paidConfirm = paidHold.ok
    ? confirmBooking({
        store: paidStore,
        reservationId: "res_paid",
        paymentVerified: true,
        providerPaymentRef: "pi_fixture_verified",
        capturedAtIso: nowIso,
        nowIso,
      })
    : { ok: false as const, reason: "hold_failed" };
  steps.optional_verified_payment =
    paidConfirm.ok === true &&
    paidConfirm.payment?.paymentVerified === true &&
    paidConfirm.payment.liveChargeExecuted === false;

  const unpaidDeny = (() => {
    const s = createBookingStore("fixture_memory");
    holdBooking({
      store: s,
      service: servicePaid,
      reservationId: "res_deny",
      staffId: staff.staffId,
      resourceId: null,
      customerRef: "cust_d",
      startUtcIso: start,
      timezone: "Europe/Oslo",
      idempotencyKey: "hold-deny",
      correlationId: "f2-deny",
      nowIso,
    });
    return confirmBooking({
      store: s,
      reservationId: "res_deny",
      paymentVerified: false,
      nowIso,
    });
  })();
  steps.unverified_payment_denied =
    unpaidDeny.ok === false && unpaidDeny.reason === "unverified_payment";

  const dst = f2DstSpringForwardSlot();
  steps.dst_mapping =
    Date.parse(dst.beforeGapUtc) < Date.parse(dst.afterGapUtc) &&
    Date.parse(dst.afterGapUtc) - Date.parse(dst.beforeGapUtc) === 60 * 60_000;

  const durableBlocked = holdBooking({
    store: createBookingStore("contract_only"),
    service: serviceFree,
    reservationId: "res_block",
    staffId: staff.staffId,
    resourceId: null,
    customerRef: "cust_x",
    startUtcIso: start,
    timezone: "Europe/Oslo",
    idempotencyKey: "hold-block",
    correlationId: "f2-block",
    nowIso,
  });
  steps.fail_closed_without_durable =
    durableBlocked.ok === false &&
    durableBlocked.reason === "durable_safety_unavailable";

  const ops = buildBookingOpsEvent({
    kind: "reservation_confirmed",
    tenantId: TENANT,
    correlationId: "f2-ops",
    idempotencyKey: "ops-1",
    occurredAtIso: nowIso,
  });
  steps.ops_event_disarmed = ops.alertSendArmed === false;

  const allOk = Object.values(steps).every(Boolean);
  if (!allOk) {
    notes.push(
      ...Object.entries(steps)
        .filter(([, v]) => !v)
        .map(([k]) => `fail:${k}`),
    );
  }

  return {
    fixtureId: F2_FIXTURE_ID,
    environment: "fixture_memory",
    runtimeEvidence: false,
    productionClaim: false,
    steps,
    notes,
  };
}
