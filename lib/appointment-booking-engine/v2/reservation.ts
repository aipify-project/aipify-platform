/**
 * Reservation lifecycle — hold / confirm / cancel / reschedule / expiry.
 * Atomic overlap protection in fixture memory; fail closed without durable safety.
 */

import {
  admitBookingPaymentResult,
  prepareBookingCancelRefundIntent,
  prepareBookingPaymentRequest,
  type BookingVerifiedPaymentResult,
} from "@/lib/app-commerce/booking-payment-interface";
import { addMinutesIso, rangesOverlap } from "./time";
import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_DURABLE_SAFETY_VERIFIED,
  BOOKING_ENGINE_CONTRACT_ID,
  BOOKING_ENGINE_CONTRACT_VERSION,
  type BookingDurableMode,
  type BookingReminderIntent,
  type BookingReservation,
  type BookingServiceDefinition,
} from "./types";

export type BookingStore = {
  mode: BookingDurableMode;
  byId: Map<string, BookingReservation>;
  byIdempotency: Map<string, string>;
  paymentPriors: Map<string, BookingVerifiedPaymentResult>;
  reminders: BookingReminderIntent[];
};

export function createBookingStore(
  mode: BookingDurableMode = "fixture_memory",
): BookingStore {
  return {
    mode,
    byId: new Map(),
    byIdempotency: new Map(),
    paymentPriors: new Map(),
    reminders: [],
  };
}

export function assertBookingWriteAllowed(store: BookingStore):
  | { ok: true }
  | { ok: false; reason: "durable_safety_unavailable" | "activation_disabled_for_live" } {
  if (store.mode === "contract_only") {
    return { ok: false, reason: "durable_safety_unavailable" };
  }
  if (store.mode === "durable_sql_verified" && !BOOKING_DURABLE_SAFETY_VERIFIED) {
    return { ok: false, reason: "durable_safety_unavailable" };
  }
  if (store.mode === "durable_sql_verified" && !BOOKING_ACTIVATION_ENABLED) {
    return { ok: false, reason: "activation_disabled_for_live" };
  }
  return { ok: true };
}

function expireHolds(store: BookingStore, nowIso: string): void {
  for (const r of store.byId.values()) {
    if (
      r.status === "hold" &&
      r.holdExpiresAtIso &&
      Date.parse(r.holdExpiresAtIso) <= Date.parse(nowIso)
    ) {
      store.byId.set(r.reservationId, {
        ...r,
        status: "expired",
        updatedAtIso: nowIso,
      });
    }
  }
}

function conflicts(
  store: BookingStore,
  candidate: {
    staffId: string | null;
    resourceId: string | null;
    startUtcIso: string;
    endUtcIso: string;
    excludeId?: string;
  },
  nowIso: string,
): boolean {
  expireHolds(store, nowIso);
  for (const r of store.byId.values()) {
    if (candidate.excludeId && r.reservationId === candidate.excludeId) continue;
    if (
      r.status === "cancelled" ||
      r.status === "expired" ||
      r.status === "rescheduled"
    ) {
      continue;
    }
    const staffHit =
      candidate.staffId && r.staffId && candidate.staffId === r.staffId;
    const resourceHit =
      candidate.resourceId && r.resourceId && candidate.resourceId === r.resourceId;
    if (!staffHit && !resourceHit) continue;
    if (
      rangesOverlap(
        candidate.startUtcIso,
        candidate.endUtcIso,
        r.range.startUtcIso,
        r.range.endUtcIso,
      )
    ) {
      return true;
    }
  }
  return false;
}

export type HoldBookingInput = {
  store: BookingStore;
  service: BookingServiceDefinition;
  reservationId: string;
  staffId: string | null;
  resourceId: string | null;
  customerRef: string;
  startUtcIso: string;
  timezone: string;
  idempotencyKey: string;
  correlationId: string;
  holdMinutes?: number;
  nowIso?: string;
};

export type HoldBookingResult =
  | { ok: true; reservation: BookingReservation; replay: boolean }
  | {
      ok: false;
      reason:
        | "durable_safety_unavailable"
        | "activation_disabled_for_live"
        | "tenant_mismatch"
        | "overlap"
        | "idempotency_conflict"
        | "invalid_range";
    };

export function holdBooking(input: HoldBookingInput): HoldBookingResult {
  const gate = assertBookingWriteAllowed(input.store);
  if (!gate.ok) return gate;

  const nowIso = input.nowIso ?? new Date().toISOString();
  const existingId = input.store.byIdempotency.get(input.idempotencyKey);
  if (existingId) {
    const prior = input.store.byId.get(existingId);
    if (!prior) return { ok: false, reason: "idempotency_conflict" };
    if (
      prior.range.startUtcIso === input.startUtcIso &&
      prior.serviceId === input.service.serviceId &&
      prior.tenantId === input.service.tenantId
    ) {
      return { ok: true, reservation: prior, replay: true };
    }
    return { ok: false, reason: "idempotency_conflict" };
  }

  if (input.service.tenantId.trim() === "") {
    return { ok: false, reason: "tenant_mismatch" };
  }

  const endUtcIso = addMinutesIso(
    input.startUtcIso,
    input.service.durationMinutes,
  );
  if (!(Date.parse(input.startUtcIso) < Date.parse(endUtcIso))) {
    return { ok: false, reason: "invalid_range" };
  }

  const bufferedStart = addMinutesIso(
    input.startUtcIso,
    -input.service.bufferBeforeMinutes,
  );
  const bufferedEnd = addMinutesIso(endUtcIso, input.service.bufferAfterMinutes);

  if (
    conflicts(
      input.store,
      {
        staffId: input.staffId,
        resourceId: input.resourceId,
        startUtcIso: bufferedStart,
        endUtcIso: bufferedEnd,
      },
      nowIso,
    )
  ) {
    return { ok: false, reason: "overlap" };
  }

  const holdMinutes = input.holdMinutes ?? 10;
  const reservation: BookingReservation = {
    reservationId: input.reservationId,
    tenantId: input.service.tenantId,
    serviceId: input.service.serviceId,
    staffId: input.staffId,
    resourceId: input.resourceId,
    customerRef: input.customerRef,
    status: input.service.paymentRequired ? "pending_payment" : "hold",
    range: { startUtcIso: input.startUtcIso, endUtcIso },
    timezone: input.timezone,
    holdExpiresAtIso: addMinutesIso(nowIso, holdMinutes),
    paymentRequired: input.service.paymentRequired,
    paymentVerified: false,
    providerPaymentRef: null,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    reminderIntentEmitted: false,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  input.store.byId.set(reservation.reservationId, reservation);
  input.store.byIdempotency.set(input.idempotencyKey, reservation.reservationId);
  return { ok: true, reservation, replay: false };
}

/**
 * Concurrent hold helper — simulates atomic durable boundary for F2.
 * Second overlapping hold must fail when first succeeded.
 */
export function holdBookingConcurrentPair(input: {
  store: BookingStore;
  service: BookingServiceDefinition;
  a: Omit<HoldBookingInput, "store" | "service">;
  b: Omit<HoldBookingInput, "store" | "service">;
}): { first: HoldBookingResult; second: HoldBookingResult } {
  const first = holdBooking({ ...input.a, store: input.store, service: input.service });
  const second = holdBooking({ ...input.b, store: input.store, service: input.service });
  return { first, second };
}

export function confirmBooking(input: {
  store: BookingStore;
  reservationId: string;
  paymentVerified?: boolean;
  providerPaymentRef?: string | null;
  capturedAtIso?: string | null;
  nowIso?: string;
}):
  | { ok: true; reservation: BookingReservation; payment: BookingVerifiedPaymentResult | null }
  | {
      ok: false;
      reason:
        | "durable_safety_unavailable"
        | "activation_disabled_for_live"
        | "not_found"
        | "expired"
        | "invalid_status"
        | "payment_denied"
        | string;
    } {
  const gate = assertBookingWriteAllowed(input.store);
  if (!gate.ok) return gate;

  const nowIso = input.nowIso ?? new Date().toISOString();
  expireHolds(input.store, nowIso);
  const current = input.store.byId.get(input.reservationId);
  if (!current) return { ok: false, reason: "not_found" };
  if (current.status === "expired") return { ok: false, reason: "expired" };
  if (current.status !== "hold" && current.status !== "pending_payment") {
    if (current.status === "confirmed") {
      return { ok: true, reservation: current, payment: null };
    }
    return { ok: false, reason: "invalid_status" };
  }

  let payment: BookingVerifiedPaymentResult | null = null;
  if (current.paymentRequired) {
    const request = prepareBookingPaymentRequest({
      tenantId: current.tenantId,
      reservationReference: current.reservationId,
      paymentRequired: true,
      amountMinor: 5000,
      currency: "NOK",
      expiresAtIso: current.holdExpiresAtIso ?? addMinutesIso(nowIso, 10),
      idempotencyKey: `pay:${current.idempotencyKey}`,
      correlationId: current.correlationId,
    });
    if (!request.ok) return { ok: false, reason: request.reason };
    const admitted = admitBookingPaymentResult({
      request: request.request,
      paymentVerified: Boolean(input.paymentVerified),
      providerPaymentRef: input.providerPaymentRef ?? null,
      capturedAtIso: input.capturedAtIso ?? null,
      nowIso,
      priorByIdempotency: input.store.paymentPriors,
    });
    if (!admitted.ok) {
      return { ok: false, reason: admitted.reason };
    }
    payment = admitted.result;
  } else {
    const request = prepareBookingPaymentRequest({
      tenantId: current.tenantId,
      reservationReference: current.reservationId,
      paymentRequired: false,
      amountMinor: null,
      currency: "NOK",
      expiresAtIso: current.holdExpiresAtIso ?? addMinutesIso(nowIso, 10),
      idempotencyKey: `pay:${current.idempotencyKey}`,
      correlationId: current.correlationId,
    });
    if (!request.ok) return { ok: false, reason: request.reason };
    const admitted = admitBookingPaymentResult({
      request: request.request,
      paymentVerified: false,
      providerPaymentRef: null,
      nowIso,
      priorByIdempotency: input.store.paymentPriors,
    });
    if (!admitted.ok) return { ok: false, reason: admitted.reason };
    payment = admitted.result;
  }

  const reminder: BookingReminderIntent = {
    intentId: `rem_${current.reservationId}`,
    tenantId: current.tenantId,
    reservationId: current.reservationId,
    channelHint: "email",
    scheduledForIso: addMinutesIso(current.range.startUtcIso, -60),
    sendArmed: false,
    idempotencyKey: `reminder:${current.reservationId}`,
  };
  input.store.reminders.push(reminder);

  const next: BookingReservation = {
    ...current,
    status: "confirmed",
    paymentVerified: payment.paymentVerified,
    providerPaymentRef: payment.providerPaymentRef,
    holdExpiresAtIso: null,
    reminderIntentEmitted: true,
    updatedAtIso: nowIso,
  };
  input.store.byId.set(next.reservationId, next);
  return { ok: true, reservation: next, payment };
}

export function cancelBooking(input: {
  store: BookingStore;
  reservationId: string;
  reason: string;
  nowIso?: string;
}):
  | { ok: true; reservation: BookingReservation }
  | {
      ok: false;
      reason:
        | "durable_safety_unavailable"
        | "activation_disabled_for_live"
        | "not_found"
        | "missing_fields";
    } {
  const gate = assertBookingWriteAllowed(input.store);
  if (!gate.ok) return gate;
  const nowIso = input.nowIso ?? new Date().toISOString();
  const current = input.store.byId.get(input.reservationId);
  if (!current) return { ok: false, reason: "not_found" };

  const intent = prepareBookingCancelRefundIntent({
    tenantId: current.tenantId,
    reservationReference: current.reservationId,
    intent: current.paymentVerified ? "refund_verified" : "release_hold",
    adjustmentIdempotencyKey: `cancel:${current.reservationId}:${nowIso}`,
    reason: input.reason,
  });
  if ("ok" in intent && intent.ok === false) {
    return { ok: false, reason: "missing_fields" };
  }

  const next: BookingReservation = {
    ...current,
    status: "cancelled",
    updatedAtIso: nowIso,
  };
  input.store.byId.set(next.reservationId, next);
  return { ok: true, reservation: next };
}

export function rescheduleBooking(input: {
  store: BookingStore;
  reservationId: string;
  newStartUtcIso: string;
  service: BookingServiceDefinition;
  nowIso?: string;
}):
  | { ok: true; previous: BookingReservation; reservation: BookingReservation }
  | {
      ok: false;
      reason:
        | "durable_safety_unavailable"
        | "activation_disabled_for_live"
        | "not_found"
        | "overlap"
        | "invalid_status";
    } {
  const gate = assertBookingWriteAllowed(input.store);
  if (!gate.ok) return gate;
  const nowIso = input.nowIso ?? new Date().toISOString();
  const current = input.store.byId.get(input.reservationId);
  if (!current) return { ok: false, reason: "not_found" };
  if (current.status !== "confirmed" && current.status !== "hold") {
    return { ok: false, reason: "invalid_status" };
  }

  const endUtcIso = addMinutesIso(
    input.newStartUtcIso,
    input.service.durationMinutes,
  );
  const bufferedStart = addMinutesIso(
    input.newStartUtcIso,
    -input.service.bufferBeforeMinutes,
  );
  const bufferedEnd = addMinutesIso(endUtcIso, input.service.bufferAfterMinutes);
  if (
    conflicts(
      input.store,
      {
        staffId: current.staffId,
        resourceId: current.resourceId,
        startUtcIso: bufferedStart,
        endUtcIso: bufferedEnd,
        excludeId: current.reservationId,
      },
      nowIso,
    )
  ) {
    return { ok: false, reason: "overlap" };
  }

  const previous = { ...current };
  const next: BookingReservation = {
    ...current,
    range: { startUtcIso: input.newStartUtcIso, endUtcIso },
    status: current.status === "hold" ? "hold" : "confirmed",
    updatedAtIso: nowIso,
  };
  input.store.byId.set(next.reservationId, next);
  return { ok: true, previous, reservation: next };
}

export function bookingContractMeta() {
  return {
    contractId: BOOKING_ENGINE_CONTRACT_ID,
    version: BOOKING_ENGINE_CONTRACT_VERSION,
    durableSafetyVerified: BOOKING_DURABLE_SAFETY_VERIFIED,
    activationEnabled: BOOKING_ACTIVATION_ENABLED,
  };
}
