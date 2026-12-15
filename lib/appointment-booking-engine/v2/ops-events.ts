/**
 * Booking / Connect operational events → Agent 3 (disarmed).
 * No outbound sends from Agent 5.
 */

export const BOOKING_OPS_EVENT_VERSION = "1.0.0" as const;

export type BookingOpsEventKind =
  | "reservation_held"
  | "reservation_confirmed"
  | "reservation_cancelled"
  | "reservation_expired"
  | "reminder_intent"
  | "connect_webhook_admitted"
  | "connect_webhook_rejected"
  | "connect_knowledge_proposed";

export type BookingOpsEvent = {
  version: typeof BOOKING_OPS_EVENT_VERSION;
  kind: BookingOpsEventKind;
  tenantId: string;
  correlationId: string;
  idempotencyKey: string;
  occurredAtIso: string;
  /** A3 owns delivery; A5 never arms send. */
  alertSendArmed: false;
  payload: Record<string, string | number | boolean | null>;
};

export function buildBookingOpsEvent(input: {
  kind: BookingOpsEventKind;
  tenantId: string;
  correlationId: string;
  idempotencyKey: string;
  occurredAtIso: string;
  payload?: Record<string, string | number | boolean | null>;
}): BookingOpsEvent {
  return {
    version: BOOKING_OPS_EVENT_VERSION,
    kind: input.kind,
    tenantId: input.tenantId,
    correlationId: input.correlationId,
    idempotencyKey: input.idempotencyKey,
    occurredAtIso: input.occurredAtIso,
    alertSendArmed: false,
    payload: input.payload ?? {},
  };
}
