/**
 * Agent 1 → Agent 5 — optional booking payment interface (Operational Foundation V2).
 * A1 owns financial rules; A5 owns reservation state.
 * Free bookings bypass payment and must never be marked paid.
 * No Stripe session create, no live charge, no autonomous financial writes.
 */

export const BOOKING_PAYMENT_INTERFACE_VERSION = "1.0.0" as const;
export const BOOKING_PAYMENT_INTERFACE_ID =
  "agent1.booking_payment.interface.v1" as const;

export type BookingPaymentCurrency = string; // ISO 4217 uppercase expected

export type BookingPaymentRequest = {
  interfaceId: typeof BOOKING_PAYMENT_INTERFACE_ID;
  interfaceVersion: typeof BOOKING_PAYMENT_INTERFACE_VERSION;
  tenantId: string;
  /** A5 reservation identity — opaque to A1 beyond correlation. */
  reservationReference: string;
  /** Minor units; null when paymentRequired=false (free booking). */
  amountMinor: number | null;
  currency: BookingPaymentCurrency;
  paymentRequired: boolean;
  /** ISO expiry for pending payment authorization window. */
  expiresAtIso: string;
  idempotencyKey: string;
  correlationId: string;
};

export type BookingVerifiedPaymentResult = {
  interfaceId: typeof BOOKING_PAYMENT_INTERFACE_ID;
  tenantId: string;
  reservationReference: string;
  paymentVerified: boolean;
  /** Provider payment / charge reference when verified; null for free. */
  providerPaymentRef: string | null;
  amountMinor: number | null;
  currency: BookingPaymentCurrency;
  capturedAtIso: string | null;
  idempotencyKey: string;
  /** Always false until owner YES opens live charges. */
  liveChargeExecuted: false;
};

export type BookingPaymentCancelRefundIntent = {
  interfaceId: typeof BOOKING_PAYMENT_INTERFACE_ID;
  tenantId: string;
  reservationReference: string;
  intent: "cancel_unpaid" | "refund_verified" | "release_hold";
  /** Refund/cancel never deletes history — append-only adjustment key. */
  adjustmentIdempotencyKey: string;
  reason: string;
};

export type BookingPaymentPrepareResult =
  | { ok: true; request: BookingPaymentRequest; freeBypass: boolean }
  | {
      ok: false;
      reason:
        | "missing_tenant"
        | "missing_reservation"
        | "missing_idempotency"
        | "free_must_not_claim_amount"
        | "paid_requires_positive_amount"
        | "invalid_currency"
        | "missing_expiry";
    };

export type BookingPaymentAdmitResult =
  | { ok: true; result: BookingVerifiedPaymentResult }
  | {
      ok: false;
      reason:
        | "unverified_payment"
        | "tenant_mismatch"
        | "reservation_mismatch"
        | "free_cannot_fake_paid"
        | "idempotency_replay"
        | "expired";
      prior?: BookingVerifiedPaymentResult;
    };

/**
 * Prepare optional booking payment request for A5.
 * Free: paymentRequired=false, amountMinor=null — never invent paid.
 */
export function prepareBookingPaymentRequest(input: {
  tenantId: string;
  reservationReference: string;
  paymentRequired: boolean;
  amountMinor?: number | null;
  currency?: string;
  expiresAtIso: string;
  idempotencyKey: string;
  correlationId: string;
}): BookingPaymentPrepareResult {
  if (!input.tenantId.trim()) {
    return { ok: false, reason: "missing_tenant" };
  }
  if (!input.reservationReference.trim()) {
    return { ok: false, reason: "missing_reservation" };
  }
  if (!input.idempotencyKey.trim()) {
    return { ok: false, reason: "missing_idempotency" };
  }
  if (!input.expiresAtIso.trim()) {
    return { ok: false, reason: "missing_expiry" };
  }

  if (!input.paymentRequired) {
    if (input.amountMinor != null && input.amountMinor !== 0) {
      return { ok: false, reason: "free_must_not_claim_amount" };
    }
    const request: BookingPaymentRequest = {
      interfaceId: BOOKING_PAYMENT_INTERFACE_ID,
      interfaceVersion: BOOKING_PAYMENT_INTERFACE_VERSION,
      tenantId: input.tenantId.trim(),
      reservationReference: input.reservationReference.trim(),
      amountMinor: null,
      currency: (input.currency ?? "NOK").toUpperCase(),
      paymentRequired: false,
      expiresAtIso: input.expiresAtIso,
      idempotencyKey: input.idempotencyKey.trim(),
      correlationId: input.correlationId.trim() || input.idempotencyKey.trim(),
    };
    return { ok: true, request, freeBypass: true };
  }

  const amount = input.amountMinor;
  if (amount == null || !Number.isInteger(amount) || amount <= 0) {
    return { ok: false, reason: "paid_requires_positive_amount" };
  }
  const currency = (input.currency ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, reason: "invalid_currency" };
  }

  const request: BookingPaymentRequest = {
    interfaceId: BOOKING_PAYMENT_INTERFACE_ID,
    interfaceVersion: BOOKING_PAYMENT_INTERFACE_VERSION,
    tenantId: input.tenantId.trim(),
    reservationReference: input.reservationReference.trim(),
    amountMinor: amount,
    currency,
    paymentRequired: true,
    expiresAtIso: input.expiresAtIso,
    idempotencyKey: input.idempotencyKey.trim(),
    correlationId: input.correlationId.trim() || input.idempotencyKey.trim(),
  };
  return { ok: true, request, freeBypass: false };
}

/**
 * Admit verified booking payment (or free completion). Never fakes paid for free.
 * Idempotent: same key + same verified result returns prior; conflicting denied.
 */
export function admitBookingPaymentResult(input: {
  request: BookingPaymentRequest;
  paymentVerified: boolean;
  providerPaymentRef?: string | null;
  capturedAtIso?: string | null;
  nowIso?: string;
  /** In-memory prior for fixture / same-process replay tests. */
  priorByIdempotency?: Map<string, BookingVerifiedPaymentResult>;
}): BookingPaymentAdmitResult {
  const store = input.priorByIdempotency;
  const prior = store?.get(input.request.idempotencyKey);
  if (prior) {
    const same =
      prior.paymentVerified ===
        (input.request.paymentRequired ? input.paymentVerified : true) &&
      prior.reservationReference === input.request.reservationReference &&
      prior.tenantId === input.request.tenantId;
    if (same) {
      return { ok: true, result: prior };
    }
    return { ok: false, reason: "idempotency_replay", prior };
  }

  if (input.nowIso && Date.parse(input.nowIso) > Date.parse(input.request.expiresAtIso)) {
    return { ok: false, reason: "expired" };
  }

  if (!input.request.paymentRequired) {
    if (input.paymentVerified && input.providerPaymentRef) {
      return { ok: false, reason: "free_cannot_fake_paid" };
    }
    const result: BookingVerifiedPaymentResult = {
      interfaceId: BOOKING_PAYMENT_INTERFACE_ID,
      tenantId: input.request.tenantId,
      reservationReference: input.request.reservationReference,
      paymentVerified: true,
      providerPaymentRef: null,
      amountMinor: null,
      currency: input.request.currency,
      capturedAtIso: null,
      idempotencyKey: input.request.idempotencyKey,
      liveChargeExecuted: false,
    };
    store?.set(input.request.idempotencyKey, result);
    return { ok: true, result };
  }

  if (!input.paymentVerified || !input.providerPaymentRef?.trim()) {
    return { ok: false, reason: "unverified_payment" };
  }

  const result: BookingVerifiedPaymentResult = {
    interfaceId: BOOKING_PAYMENT_INTERFACE_ID,
    tenantId: input.request.tenantId,
    reservationReference: input.request.reservationReference,
    paymentVerified: true,
    providerPaymentRef: input.providerPaymentRef.trim(),
    amountMinor: input.request.amountMinor,
    currency: input.request.currency,
    capturedAtIso: input.capturedAtIso ?? null,
    idempotencyKey: input.request.idempotencyKey,
    liveChargeExecuted: false,
  };
  store?.set(input.request.idempotencyKey, result);
  return { ok: true, result };
}

export function prepareBookingCancelRefundIntent(input: {
  tenantId: string;
  reservationReference: string;
  intent: BookingPaymentCancelRefundIntent["intent"];
  adjustmentIdempotencyKey: string;
  reason: string;
}): BookingPaymentCancelRefundIntent | { ok: false; reason: "missing_fields" } {
  if (
    !input.tenantId.trim() ||
    !input.reservationReference.trim() ||
    !input.adjustmentIdempotencyKey.trim() ||
    !input.reason.trim()
  ) {
    return { ok: false, reason: "missing_fields" };
  }
  return {
    interfaceId: BOOKING_PAYMENT_INTERFACE_ID,
    tenantId: input.tenantId.trim(),
    reservationReference: input.reservationReference.trim(),
    intent: input.intent,
    adjustmentIdempotencyKey: input.adjustmentIdempotencyKey.trim(),
    reason: input.reason.trim(),
  };
}
