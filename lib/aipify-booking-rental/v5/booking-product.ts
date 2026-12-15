/**
 * Aipify Booking complete product orchestration (V5).
 * Reuses appointment-booking-engine v2 Reservation Engine — no parallel store.
 */

import {
  cancelBooking,
  confirmBooking,
  createBookingStore,
  holdBooking,
  listAvailabilitySlots,
  projectReservationToCalendarEvent,
  rescheduleBooking,
  type BookingServiceDefinition,
  type BookingStaffSchedule,
  type BookingStore,
  type BookingReservation,
} from "@/lib/appointment-booking-engine/v2";
import type { ProductEntitlementState, BookableObject } from "../types";
import { AIPIFY_BOOKING_PRODUCT_KEY } from "../types";
import { assertCanEnableObject, countActiveObjects } from "../capacity";
import { assertBookingFreeOfRentalCollisions } from "../cross-product-locks";
import type { RentalReservation } from "../types";
import { hasPermission, type AppRole } from "../permissions";

export type BookingApprovalMode = "automatic" | "manual";

export type BookingProductPolicy = {
  approvalMode: BookingApprovalMode;
  holdMinutes: number;
  allowReschedule: boolean;
  allowCancel: boolean;
  /** Deterministic booking works when Kompis is unavailable. */
  manualOperationsEnabled: true;
};

export const DEFAULT_BOOKING_PRODUCT_POLICY: BookingProductPolicy = {
  approvalMode: "manual",
  holdMinutes: 15,
  allowReschedule: true,
  allowCancel: true,
  manualOperationsEnabled: true,
};

export type BookingProductContext = {
  entitlement: ProductEntitlementState;
  objects: BookableObject[];
  rentals: RentalReservation[];
  store: BookingStore;
  policy: BookingProductPolicy;
  role: AppRole;
};

export function createBookingProductContext(input: {
  entitlement: ProductEntitlementState;
  objects?: BookableObject[];
  rentals?: RentalReservation[];
  role?: AppRole;
  policy?: Partial<BookingProductPolicy>;
}): BookingProductContext {
  return {
    entitlement: input.entitlement,
    objects: input.objects ?? [],
    rentals: input.rentals ?? [],
    store: createBookingStore("fixture_memory"),
    policy: { ...DEFAULT_BOOKING_PRODUCT_POLICY, ...input.policy },
    role: input.role ?? "owner",
  };
}

function assertBookingAccess(
  ctx: BookingProductContext,
  permission:
    | "booking.view"
    | "booking.manage_appointments"
    | "booking.approve_holds"
    | "booking.manage_objects",
): { ok: true } | { ok: false; code: string } {
  if (ctx.entitlement.productKey !== AIPIFY_BOOKING_PRODUCT_KEY) {
    return { ok: false, code: "wrong_product" };
  }
  if (!ctx.entitlement.active) return { ok: false, code: "entitlement_inactive" };
  if (!hasPermission(ctx.role, permission)) return { ok: false, code: "permission_denied" };
  return { ok: true };
}

export function enableBookableObject(
  ctx: BookingProductContext,
  candidate: BookableObject,
) {
  const access = assertBookingAccess(ctx, "booking.manage_objects");
  if (!access.ok) return access;
  return assertCanEnableObject({
    entitlement: ctx.entitlement,
    objects: ctx.objects,
    candidate,
  });
}

export function getBookingAvailability(input: {
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  staff: BookingStaffSchedule;
  dayLocal: { year: number; month: number; day: number };
  nowIso?: string;
}) {
  const access = assertBookingAccess(input.ctx, "booking.view");
  if (!access.ok) return { ok: false as const, code: access.code, slots: [] as const };
  const slots = listAvailabilitySlots({
    service: input.service,
    staff: input.staff,
    dayLocal: input.dayLocal,
    existing: [...input.ctx.store.byId.values()],
    nowIso: input.nowIso ?? new Date().toISOString(),
  });
  return { ok: true as const, slots };
}

export function placeBookingHold(input: {
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  reservationId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  startUtcIso: string;
  timezone: string;
  idempotencyKey: string;
  correlationId: string;
  nowIso?: string;
}) {
  const access = assertBookingAccess(input.ctx, "booking.manage_appointments");
  if (!access.ok) return { ok: false as const, reason: access.code };

  if (input.resourceId) {
    const cross = assertBookingFreeOfRentalCollisions({
      tenantId: input.ctx.entitlement.tenantId,
      objects: input.ctx.objects,
      candidate: {
        holdId: input.reservationId,
        tenantId: input.ctx.entitlement.tenantId,
        objectId: input.resourceId,
        startUtcIso: input.startUtcIso,
        endUtcIso: new Date(
          Date.parse(input.startUtcIso) + input.service.durationMinutes * 60_000,
        ).toISOString(),
        status: "held",
      },
      rentals: input.ctx.rentals,
    });
    if (!cross.ok) return { ok: false as const, reason: "cross_product_collision" };
  }

  return holdBooking({
    store: input.ctx.store,
    service: input.service,
    reservationId: input.reservationId,
    staffId: input.staffId,
    resourceId: input.resourceId,
    customerRef: input.customerRef,
    startUtcIso: input.startUtcIso,
    timezone: input.timezone,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    holdMinutes: input.ctx.policy.holdMinutes,
    nowIso: input.nowIso,
  });
}

export function approveOrConfirmBooking(input: {
  ctx: BookingProductContext;
  reservationId: string;
  nowIso?: string;
}) {
  const reservation = input.ctx.store.byId.get(input.reservationId);
  if (!reservation) return { ok: false as const, reason: "not_found" };

  if (input.ctx.policy.approvalMode === "manual") {
    const access = assertBookingAccess(input.ctx, "booking.approve_holds");
    if (!access.ok) return { ok: false as const, reason: access.code };
  } else {
    const access = assertBookingAccess(input.ctx, "booking.manage_appointments");
    if (!access.ok) return { ok: false as const, reason: access.code };
  }

  return confirmBooking({
    store: input.ctx.store,
    reservationId: input.reservationId,
    nowIso: input.nowIso,
  });
}

export function cancelCustomerBooking(input: {
  ctx: BookingProductContext;
  reservationId: string;
  reason?: string;
  nowIso?: string;
}) {
  if (!input.ctx.policy.allowCancel) return { ok: false as const, reason: "cancel_disabled" };
  const access = assertBookingAccess(input.ctx, "booking.manage_appointments");
  if (!access.ok) return { ok: false as const, reason: access.code };
  return cancelBooking({
    store: input.ctx.store,
    reservationId: input.reservationId,
    reason: input.reason ?? "customer_or_staff_cancel",
    nowIso: input.nowIso,
  });
}

export function rescheduleCustomerBooking(input: {
  ctx: BookingProductContext;
  reservationId: string;
  service: BookingServiceDefinition;
  newStartUtcIso: string;
  nowIso?: string;
}) {
  if (!input.ctx.policy.allowReschedule) {
    return { ok: false as const, reason: "reschedule_disabled" };
  }
  const access = assertBookingAccess(input.ctx, "booking.manage_appointments");
  if (!access.ok) return { ok: false as const, reason: access.code };
  return rescheduleBooking({
    store: input.ctx.store,
    reservationId: input.reservationId,
    service: input.service,
    newStartUtcIso: input.newStartUtcIso,
    nowIso: input.nowIso,
  });
}

/** Manual staff booking path — works without Kompis. */
export function manualStaffBooking(input: {
  ctx: BookingProductContext;
  service: BookingServiceDefinition;
  reservationId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  startUtcIso: string;
  timezone: string;
  idempotencyKey: string;
  correlationId: string;
  nowIso?: string;
}) {
  if (!input.ctx.policy.manualOperationsEnabled) {
    return { ok: false as const, reason: "manual_ops_disabled" };
  }
  const held = placeBookingHold(input);
  if (!held.ok) return held;
  if (input.ctx.policy.approvalMode === "automatic") {
    return approveOrConfirmBooking({
      ctx: input.ctx,
      reservationId: input.reservationId,
      nowIso: input.nowIso,
    });
  }
  return held;
}

export function listCustomerBookingHistory(
  ctx: BookingProductContext,
  customerRef: string,
): BookingReservation[] {
  const access = assertBookingAccess(ctx, "booking.view");
  if (!access.ok) return [];
  return [...ctx.store.byId.values()]
    .filter((r) => r.customerRef === customerRef && r.tenantId === ctx.entitlement.tenantId)
    .sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
}

export function listBookingCalendarEntries(ctx: BookingProductContext) {
  const access = assertBookingAccess(ctx, "booking.view");
  if (!access.ok) return [];
  return [...ctx.store.byId.values()]
    .filter((r) => r.status === "confirmed" || r.status === "hold" || r.status === "pending_payment")
    .map((r) => projectReservationToCalendarEvent(r));
}

export function bookingProductCapacitySnapshot(ctx: BookingProductContext) {
  return {
    used: countActiveObjects(
      ctx.objects,
      AIPIFY_BOOKING_PRODUCT_KEY,
      ctx.entitlement.tenantId,
    ),
    maxObjects: ctx.entitlement.maxObjects,
    active: ctx.entitlement.active,
  };
}
