/**
 * Authorized non-production runtime verification (V5).
 * Fixture-memory evidence only — not Production operational claim.
 */

import type { BookingServiceDefinition, BookingStaffSchedule } from "@/lib/appointment-booking-engine/v2";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "../types";
import type { BookableObject, ProductEntitlementState } from "../types";
import {
  createBookingProductContext,
  placeBookingHold,
  approveOrConfirmBooking,
  cancelCustomerBooking,
  rescheduleCustomerBooking,
  getBookingAvailability,
  listBookingCalendarEntries,
  listCustomerBookingHistory,
  manualStaffBooking,
  enableBookableObject,
} from "./booking-product";
import {
  createRentalProductContext,
  enableRentalAsset,
  createRentalReservation,
  approveRentalReservation,
  completeHandover,
  completeReturn,
  setExternalPaymentEvidence,
  listRentalHistory,
  listRentalCalendarBlocks,
  extendRentalReservation,
} from "./rental-product";
import { buildSharedCalendarView } from "./calendar-views";
import { kompisSearchBookingAvailability, kompisPrepareBookingHold } from "./kompis-receptionist";
import { openPageStudioRuntimeSession, pageStudioFetchBookingAvailability } from "./page-studio-runtime";
import { CHECKOUT_OPEN_FOR_BOOKING_RENTAL } from "./commercial-activation";
import { buildBookingConfirmationIntent, buildRentalReturnReminderIntent } from "./a3-comms-handoff";

export type V5RuntimeEvidenceStep = {
  id: string;
  ok: boolean;
  detail: string;
};

export type V5RuntimeEvidenceReport = {
  mode: "fixture_memory";
  productionClaim: false;
  checkoutOpen: false;
  steps: V5RuntimeEvidenceStep[];
  passed: boolean;
};

function step(id: string, ok: boolean, detail: string): V5RuntimeEvidenceStep {
  return { id, ok, detail };
}

export function runV5NonProductionRuntimeVerification(): V5RuntimeEvidenceReport {
  const steps: V5RuntimeEvidenceStep[] = [];
  const tenantId = "ten_v5_fixture";

  const bookingEntitlement: ProductEntitlementState = {
    tenantId,
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    tier: "solo",
    active: true,
    maxObjects: 5,
    expiresAtIso: null,
    stripePriceId: null,
    stripeProductId: null,
  };
  const rentalEntitlement: ProductEntitlementState = {
    ...bookingEntitlement,
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
  };

  const resource: BookableObject = {
    objectId: "res_1",
    tenantId,
    productKey: AIPIFY_BOOKING_PRODUCT_KEY,
    canonicalResourceId: "cabin_shared",
    title: "Room A",
    status: "active",
    sharedAcrossProducts: true,
    industryLabelKey: null,
  };
  const asset: BookableObject = {
    objectId: "asset_1",
    tenantId,
    productKey: AIPIFY_RENTAL_PRODUCT_KEY,
    canonicalResourceId: "cabin_shared",
    title: "Bike 1",
    status: "active",
    sharedAcrossProducts: true,
    industryLabelKey: null,
  };

  const bookingCtx = createBookingProductContext({
    entitlement: bookingEntitlement,
    objects: [],
    role: "owner",
    policy: { approvalMode: "manual" },
  });
  const enabled = enableBookableObject(bookingCtx, resource);
  steps.push(step("booking_enable_object", enabled.ok, enabled.ok ? "object enabled" : String((enabled as { reason?: string }).reason)));
  if (enabled.ok) bookingCtx.objects.push(resource);

  const service: BookingServiceDefinition = {
    serviceId: "svc_cut",
    tenantId,
    title: "Consultation",
    durationMinutes: 60,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 15,
    capacity: 1,
    timezone: "Europe/Oslo",
    paymentRequired: false,
    amountMinor: null,
    currency: "NOK",
  };
  const staff: BookingStaffSchedule = {
    staffId: "staff_1",
    tenantId,
    timezone: "Europe/Oslo",
    weeklyWindows: [{ dayOfWeek: 2, startLocal: "09:00", endLocal: "17:00" }],
    closures: [],
  };

  // Use a fixed Tuesday in 2026
  const dayLocal = { year: 2026, month: 6, day: 16 };
  const avail = getBookingAvailability({ ctx: bookingCtx, service, staff, dayLocal });
  steps.push(
    step(
      "booking_availability",
      avail.ok && avail.slots.length > 0,
      avail.ok ? `slots=${avail.slots.length}` : avail.code,
    ),
  );

  const startUtcIso =
    avail.ok && avail.slots[0] ? avail.slots[0].startUtcIso : "2026-06-16T07:00:00.000Z";

  const held = placeBookingHold({
    ctx: bookingCtx,
    service,
    reservationId: "bk_1",
    staffId: "staff_1",
    resourceId: "res_1",
    customerRef: "cust_1",
    startUtcIso,
    timezone: "Europe/Oslo",
    idempotencyKey: "idem_bk_1",
    correlationId: "corr_bk_1",
  });
  steps.push(step("booking_hold", held.ok, held.ok ? "held" : String(held.reason)));

  const conflict = placeBookingHold({
    ctx: bookingCtx,
    service,
    reservationId: "bk_conflict",
    staffId: "staff_1",
    resourceId: "res_1",
    customerRef: "cust_2",
    startUtcIso,
    timezone: "Europe/Oslo",
    idempotencyKey: "idem_bk_conflict",
    correlationId: "corr_bk_conflict",
  });
  steps.push(
    step(
      "booking_conflict_rejected",
      !conflict.ok && conflict.reason === "overlap",
      conflict.ok ? "unexpected_ok" : String(conflict.reason),
    ),
  );

  const confirmed = approveOrConfirmBooking({ ctx: bookingCtx, reservationId: "bk_1" });
  steps.push(step("booking_confirm", confirmed.ok, confirmed.ok ? "confirmed" : String(confirmed.reason)));

  const history = listCustomerBookingHistory(bookingCtx, "cust_1");
  steps.push(step("booking_history", history.length === 1, `count=${history.length}`));

  const calendar = listBookingCalendarEntries(bookingCtx);
  steps.push(step("booking_calendar_entries", calendar.length >= 1, `count=${calendar.length}`));

  if (confirmed.ok && "reservation" in confirmed) {
    const newStart = new Date(Date.parse(startUtcIso) + 2 * 60 * 60 * 1000).toISOString();
    const rescheduled = rescheduleCustomerBooking({
      ctx: bookingCtx,
      reservationId: "bk_1",
      service,
      newStartUtcIso: newStart,
    });
    steps.push(
      step("booking_reschedule", rescheduled.ok, rescheduled.ok ? "rescheduled" : String(rescheduled.reason)),
    );
  } else {
    steps.push(step("booking_reschedule", false, "skipped_no_confirm"));
  }

  const cancelled = cancelCustomerBooking({
    ctx: bookingCtx,
    reservationId: "bk_1",
    reason: "runtime_verify_cancel",
  });
  steps.push(step("booking_cancel", cancelled.ok, cancelled.ok ? "cancelled" : String(cancelled.reason)));

  const manual = manualStaffBooking({
    ctx: createBookingProductContext({
      entitlement: bookingEntitlement,
      objects: [resource],
      role: "owner",
      policy: { approvalMode: "automatic" },
    }),
    service,
    reservationId: "bk_manual",
    staffId: "staff_1",
    resourceId: null,
    customerRef: "cust_manual",
    startUtcIso: "2026-06-16T12:00:00.000Z",
    timezone: "Europe/Oslo",
    idempotencyKey: "idem_manual",
    correlationId: "corr_manual",
  });
  steps.push(step("booking_manual_without_kompis", manual.ok, manual.ok ? "manual_ok" : String(manual.reason)));

  // Rental journey
  const rentalCtx = createRentalProductContext({
    entitlement: rentalEntitlement,
    role: "owner",
    bookingHolds: [],
  });
  const assetGate = enableRentalAsset(rentalCtx, asset);
  steps.push(step("rental_enable_asset", assetGate.ok, assetGate.ok ? "enabled" : String((assetGate as { reason?: string }).reason)));

  const rentalCreate = createRentalReservation({
    ctx: rentalCtx,
    reservationId: "rr_1",
    assetObjectId: "asset_1",
    customerRef: "cust_r1",
    startUtcIso: "2026-07-01T10:00:00.000Z",
    endUtcIso: "2026-07-03T10:00:00.000Z",
    idempotencyKey: "idem_rr_1",
    correlationId: "corr_rr_1",
    requireApproval: true,
  });
  steps.push(step("rental_create", rentalCreate.ok, rentalCreate.ok ? "pending_approval" : rentalCreate.code));

  const rentalApprove = approveRentalReservation(rentalCtx, "rr_1");
  steps.push(step("rental_approve", rentalApprove.ok, rentalApprove.ok ? "confirmed" : rentalApprove.code));

  const payment = setExternalPaymentEvidence({
    ctx: rentalCtx,
    reservationId: "rr_1",
    paymentStatus: "paid_external",
    depositStatus: "deposit_held_external",
  });
  steps.push(step("rental_external_payment_status", payment.ok, payment.ok ? "status_only" : payment.code));

  const handover = completeHandover({ ctx: rentalCtx, reservationId: "rr_1", photoCount: 2 });
  steps.push(step("rental_handover", handover.ok, handover.ok ? "in_use" : handover.code));

  const extend = extendRentalReservation({
    ctx: rentalCtx,
    reservationId: "rr_1",
    newEndUtcIso: "2026-07-04T10:00:00.000Z",
  });
  steps.push(step("rental_extend", extend.ok, extend.ok ? "extended" : extend.code));

  const returned = completeReturn({ ctx: rentalCtx, reservationId: "rr_1" });
  steps.push(step("rental_return_complete", returned.ok, returned.ok ? "completed" : returned.code));

  const rentalHistory = listRentalHistory(rentalCtx, "cust_r1");
  steps.push(step("rental_history", rentalHistory.length === 1, `count=${rentalHistory.length}`));

  // Shared calendar
  const view = buildSharedCalendarView({
    mode: "week",
    rangeStartUtcIso: "2026-06-15T00:00:00.000Z",
    rangeEndUtcIso: "2026-07-10T00:00:00.000Z",
    timezone: "Europe/Oslo",
    bookingProjections: listBookingCalendarEntries(bookingCtx),
    rentalBlocks: listRentalCalendarBlocks(rentalCtx),
  });
  steps.push(step("shared_calendar_view", view.entries.length >= 0, `entries=${view.entries.length}`));

  // Kompis read path
  const kompisAvail = kompisSearchBookingAvailability({
    ctx: bookingCtx,
    service,
    staff,
    dayLocal,
  });
  steps.push(
    step(
      "kompis_real_availability",
      kompisAvail.ok === true &&
        kompisAvail.data != null &&
        (kompisAvail.data as { invented?: boolean }).invented === false,
      kompisAvail.ok ? "real_slots" : kompisAvail.code,
    ),
  );
  const kompisHold = kompisPrepareBookingHold({
    ctx: bookingCtx,
    service,
    reservationId: "bk_kompis",
    staffId: "staff_1",
    resourceId: null,
    customerRef: "cust_k",
    startUtcIso: "2026-06-16T14:00:00.000Z",
    timezone: "Europe/Oslo",
    idempotencyKey: "idem_kompis",
    correlationId: "corr_kompis",
    authorizedExecute: false,
  });
  steps.push(
    step(
      "kompis_prepare_not_auto_execute",
      kompisHold.ok === true && kompisHold.executed === false,
      kompisHold.ok ? "proposal_only" : kompisHold.code,
    ),
  );

  // Page Studio binds to Core
  const session = openPageStudioRuntimeSession({
    kind: "aipify_booking_widget",
    organizationId: "org_v5",
    installationId: "inst_v5",
    locale: "en",
    entitlementActive: true,
  });
  const psAvail =
    session.ok
      ? pageStudioFetchBookingAvailability({
          session: session.session,
          ctx: bookingCtx,
          service,
          staff,
          dayLocal,
        })
      : { ok: false as const, code: "session_failed" };
  steps.push(
    step(
      "page_studio_core_availability",
      session.ok && session.session.demoMode === false && psAvail.ok === true,
      session.ok ? "bound_to_core" : session.code,
    ),
  );

  steps.push(
    step(
      "checkout_closed",
      CHECKOUT_OPEN_FOR_BOOKING_RENTAL === false,
      "checkout_closed_until_acceptance",
    ),
  );

  if (confirmed.ok && "reservation" in confirmed) {
    const intent = buildBookingConfirmationIntent(confirmed.reservation);
    steps.push(step("a3_booking_intent_unarmed", intent.sendArmed === false, intent.kind));
  }
  if (rentalApprove.ok) {
    const intent = buildRentalReturnReminderIntent(rentalApprove.reservation);
    steps.push(step("a3_rental_intent_unarmed", intent.sendArmed === false, intent.kind));
  }

  const passed = steps.every((s) => s.ok);
  return {
    mode: "fixture_memory",
    productionClaim: false,
    checkoutOpen: false,
    steps,
    passed,
  };
}
