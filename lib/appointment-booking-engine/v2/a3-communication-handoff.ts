/**
 * Agent 5 → Agent 3 — operational / reminder communication interface.
 * Intents only; outbound send remains disarmed until A3 + owner YES.
 */

import type { BookingOpsEvent } from "./ops-events";
import type { BookingReminderIntent } from "./types";

export const BOOKING_A3_COMM_HANDOFF_ID =
  "agent5.booking.communication.interface.v1" as const;
export const BOOKING_A3_COMM_HANDOFF_VERSION = "1.0.0" as const;

export type BookingA3CommunicationHandoff = {
  handoffId: typeof BOOKING_A3_COMM_HANDOFF_ID;
  version: typeof BOOKING_A3_COMM_HANDOFF_VERSION;
  producer: "A5";
  consumer: "A3";
  tenantId: string;
  opsEvents: readonly BookingOpsEvent[];
  reminderIntents: readonly BookingReminderIntent[];
  /** Hard rule for V2 — A5 never arms delivery. */
  outboundSendArmed: false;
  idempotency: "ops.idempotencyKey + reminder.idempotencyKey";
  failureSemantics: "drop_duplicate_intents; never invent delivery success";
};

export function buildBookingA3CommunicationHandoff(input: {
  tenantId: string;
  opsEvents?: readonly BookingOpsEvent[];
  reminderIntents?: readonly BookingReminderIntent[];
}):
  | { ok: true; handoff: BookingA3CommunicationHandoff }
  | { ok: false; reason: "missing_tenant" | "armed_reminder_forbidden" } {
  if (!input.tenantId.trim()) {
    return { ok: false, reason: "missing_tenant" };
  }
  const reminders = input.reminderIntents ?? [];
  if (reminders.some((r) => r.sendArmed !== false)) {
    return { ok: false, reason: "armed_reminder_forbidden" };
  }
  const ops = input.opsEvents ?? [];
  if (ops.some((e) => e.alertSendArmed !== false)) {
    return { ok: false, reason: "armed_reminder_forbidden" };
  }
  return {
    ok: true,
    handoff: {
      handoffId: BOOKING_A3_COMM_HANDOFF_ID,
      version: BOOKING_A3_COMM_HANDOFF_VERSION,
      producer: "A5",
      consumer: "A3",
      tenantId: input.tenantId.trim(),
      opsEvents: ops,
      reminderIntents: reminders,
      outboundSendArmed: false,
      idempotency: "ops.idempotencyKey + reminder.idempotencyKey",
      failureSemantics: "drop_duplicate_intents; never invent delivery success",
    },
  };
}
