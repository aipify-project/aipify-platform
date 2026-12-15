/**
 * Agent 3 communication / telemetry handoff for Booking + Rental (V5).
 * Transport remains off until owner YES — intents only.
 */

import type { BookingReservation } from "@/lib/appointment-booking-engine/v2";
import type { RentalReservation } from "../types";

export type BookableCommsIntentKind =
  | "booking_confirmation"
  | "booking_reminder"
  | "booking_cancellation"
  | "booking_reschedule"
  | "rental_confirmation"
  | "rental_reminder_return"
  | "rental_handover"
  | "connect_integration_failure"
  | "operational_telemetry";

export type BookableCommsIntent = {
  intentId: string;
  kind: BookableCommsIntentKind;
  tenantId: string;
  referenceId: string;
  channelHint: "email" | "in_app" | "sms" | "control_center";
  scheduledForIso: string;
  sendArmed: false;
  payload: Record<string, unknown>;
};

export function buildBookingConfirmationIntent(
  reservation: BookingReservation,
): BookableCommsIntent {
  return {
    intentId: `bc:${reservation.reservationId}`,
    kind: "booking_confirmation",
    tenantId: reservation.tenantId,
    referenceId: reservation.reservationId,
    channelHint: "email",
    scheduledForIso: reservation.updatedAtIso,
    sendArmed: false,
    payload: {
      status: reservation.status,
      startUtcIso: reservation.range.startUtcIso,
      endUtcIso: reservation.range.endUtcIso,
      customerRef: reservation.customerRef,
    },
  };
}

export function buildBookingReminderIntent(
  reservation: BookingReservation,
  scheduledForIso: string,
): BookableCommsIntent {
  return {
    intentId: `br:${reservation.reservationId}:${scheduledForIso}`,
    kind: "booking_reminder",
    tenantId: reservation.tenantId,
    referenceId: reservation.reservationId,
    channelHint: "email",
    scheduledForIso,
    sendArmed: false,
    payload: {
      startUtcIso: reservation.range.startUtcIso,
      customerRef: reservation.customerRef,
    },
  };
}

export function buildRentalReturnReminderIntent(
  reservation: RentalReservation,
): BookableCommsIntent {
  return {
    intentId: `rr:${reservation.reservationId}`,
    kind: "rental_reminder_return",
    tenantId: reservation.tenantId,
    referenceId: reservation.reservationId,
    channelHint: "email",
    scheduledForIso: reservation.endUtcIso,
    sendArmed: false,
    payload: {
      assetObjectId: reservation.assetObjectId,
      customerRef: reservation.customerRef,
      endUtcIso: reservation.endUtcIso,
    },
  };
}

export function buildConnectFailureTelemetry(input: {
  tenantId: string;
  connectionId: string;
  providerId: string;
  errorClass: string;
  atIso: string;
}): BookableCommsIntent {
  return {
    intentId: `cf:${input.connectionId}:${input.atIso}`,
    kind: "connect_integration_failure",
    tenantId: input.tenantId,
    referenceId: input.connectionId,
    channelHint: "control_center",
    scheduledForIso: input.atIso,
    sendArmed: false,
    payload: {
      providerId: input.providerId,
      errorClass: input.errorClass,
    },
  };
}

export function buildAgent3CommsHandoff() {
  return {
    ownerAgent: 5,
    transportAgent: 3,
    sendArmedDefault: false,
    intents: [
      "booking_confirmation",
      "booking_reminder",
      "booking_cancellation",
      "booking_reschedule",
      "rental_confirmation",
      "rental_reminder_return",
      "rental_handover",
      "connect_integration_failure",
      "operational_telemetry",
    ] as const,
    rules: {
      noOutboundWithoutYes: true,
      noWebsiteKompisPublicChainEdits: true,
      controlCenterTelemetryOk: true,
    },
  };
}
