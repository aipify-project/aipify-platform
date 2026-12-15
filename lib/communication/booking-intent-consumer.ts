/**
 * Consume Agent 5 booking/communication handoff (Agent 3).
 * Prepares reminder/confirmation intents; never sends.
 */

import {
  buildBookingA3CommunicationHandoff,
  type BookingA3CommunicationHandoff,
} from "@/lib/appointment-booking-engine/v2/a3-communication-handoff";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";

export const BOOKING_INTENT_CONSUMER_VERSION = "1.0.0" as const;

export type ConsumedBookingIntent = {
  kind: "confirmation" | "reminder" | "ops_alert" | "cancelled";
  idempotencyKey: string;
  tenantId: string;
  correlationId: string | null;
  obsolete: boolean;
  outboundSendArmed: false;
};

export type BookingIntentConsumeResult =
  | {
      ok: true;
      handoff: BookingA3CommunicationHandoff;
      intents: ConsumedBookingIntent[];
      suppressedObsolete: number;
    }
  | { ok: false; reason: string };

/**
 * Accept A5 handoff and normalize intents for outbox preparation (disarmed).
 * Cancel/expire ops events mark prior reminder intents obsolete.
 */
export function consumeBookingCommunicationHandoff(input: {
  tenantId: string;
  opsEvents?: BookingA3CommunicationHandoff["opsEvents"];
  reminderIntents?: BookingA3CommunicationHandoff["reminderIntents"];
}): BookingIntentConsumeResult {
  if (SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED !== false) {
    return { ok: false, reason: "shared_provider_send_unexpectedly_armed" };
  }

  const built = buildBookingA3CommunicationHandoff({
    tenantId: input.tenantId,
    opsEvents: input.opsEvents,
    reminderIntents: input.reminderIntents,
  });
  if (!built.ok) {
    return { ok: false, reason: built.reason };
  }

  const cancelActive = built.handoff.opsEvents.some(
    (e) => e.kind === "reservation_cancelled" || e.kind === "reservation_expired",
  );

  const intents: ConsumedBookingIntent[] = [];
  let suppressedObsolete = 0;

  for (const rem of built.handoff.reminderIntents) {
    const obsolete = cancelActive || rem.sendArmed !== false;
    if (obsolete) suppressedObsolete += 1;
    intents.push({
      kind: "reminder",
      idempotencyKey: rem.idempotencyKey,
      tenantId: built.handoff.tenantId,
      correlationId: rem.reservationId,
      obsolete,
      outboundSendArmed: false,
    });
  }

  for (const ops of built.handoff.opsEvents) {
    const kind: ConsumedBookingIntent["kind"] =
      ops.kind === "reservation_confirmed"
        ? "confirmation"
        : ops.kind === "reservation_cancelled" || ops.kind === "reservation_expired"
          ? "cancelled"
          : "ops_alert";
    intents.push({
      kind,
      idempotencyKey: ops.idempotencyKey,
      tenantId: built.handoff.tenantId,
      correlationId: ops.correlationId,
      obsolete: false,
      outboundSendArmed: false,
    });
  }

  return {
    ok: true,
    handoff: built.handoff,
    intents,
    suppressedObsolete,
  };
}
