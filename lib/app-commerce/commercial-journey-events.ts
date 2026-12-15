/**
 * Agent 1 — Business & Commercial Engines.
 * Canonical commercial journey event kinds for Agent 3 delivery + ops monitors.
 * Emit only after committed Core state — never from checkout redirect alone.
 * This module does not send email/push or write Production.
 */

export const COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID =
  "agent1.business_commercial.journey_events.v1" as const;

export const COMMERCIAL_JOURNEY_EVENT_KINDS = [
  "registration_completed",
  "purchase_confirmed",
  "activation_completed",
  "paid_but_activation_missing",
  "purchased_but_unused",
  "trial_nearing_expiry",
  "payment_failed",
  "annual_renewal_approaching",
  "cancellation_confirmed",
  "seller_approved",
  "certification_passed",
  "first_attributed_sale",
  "commission_earned",
  "manual_payout_recorded",
] as const;

export type CommercialJourneyEventKind =
  (typeof COMMERCIAL_JOURNEY_EVENT_KINDS)[number];

export type CommercialJourneyEventEnvelope = {
  contractId: typeof COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID;
  eventKind: CommercialJourneyEventKind;
  /** Stable economic / domain identity for idempotent delivery. */
  idempotencyKey: string;
  tenantId: string;
  productKey: string | null;
  correlationId: string;
  /** ISO timestamp of committed Core state — not client redirect time. */
  committedAtIso: string;
  /** True only when payment capture is verified for purchase/commission events. */
  paymentVerified: boolean;
};

export type CommercialJourneyEmitGate =
  | { ok: true; envelope: CommercialJourneyEventEnvelope }
  | {
      ok: false;
      reason:
        | "missing_idempotency"
        | "missing_tenant"
        | "payment_not_verified"
        | "unknown_kind";
    };

const PAYMENT_REQUIRED: ReadonlySet<CommercialJourneyEventKind> = new Set([
  "purchase_confirmed",
  "paid_but_activation_missing",
  "first_attributed_sale",
  "commission_earned",
  "manual_payout_recorded",
]);

/**
 * Prepare a journey event for Agent 3 / ops consumers.
 * Does not deliver — only validates envelope readiness.
 */
export function prepareCommercialJourneyEvent(
  input: Omit<CommercialJourneyEventEnvelope, "contractId">,
): CommercialJourneyEmitGate {
  if (
    !(COMMERCIAL_JOURNEY_EVENT_KINDS as readonly string[]).includes(input.eventKind)
  ) {
    return { ok: false, reason: "unknown_kind" };
  }
  if (!input.idempotencyKey.trim()) {
    return { ok: false, reason: "missing_idempotency" };
  }
  if (!input.tenantId.trim()) {
    return { ok: false, reason: "missing_tenant" };
  }
  if (PAYMENT_REQUIRED.has(input.eventKind) && !input.paymentVerified) {
    return { ok: false, reason: "payment_not_verified" };
  }
  return {
    ok: true,
    envelope: {
      contractId: COMMERCIAL_JOURNEY_EVENTS_CONTRACT_ID,
      ...input,
    },
  };
}
