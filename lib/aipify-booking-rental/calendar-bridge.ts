/**
 * Calendar Connect bridge — Booking/Rental → Universal Calendar Layer.
 * Aipify orchestrates calendars; never replaces them.
 */

import type { RentalReservation } from "./types";
import type { BookingHoldLike } from "./cross-product-locks";

export type CalendarBlockDraft = {
  source: "booking" | "rental";
  sourceId: string;
  tenantId: string;
  title: string;
  startUtcIso: string;
  endUtcIso: string;
  busy: true;
  privateTitle: boolean;
  canonicalResourceId: string | null;
};

export function bookingHoldToCalendarBlock(input: {
  hold: BookingHoldLike;
  title: string;
  canonicalResourceId?: string | null;
}): CalendarBlockDraft {
  return {
    source: "booking",
    sourceId: input.hold.holdId,
    tenantId: input.hold.tenantId,
    title: input.title,
    startUtcIso: input.hold.startUtcIso,
    endUtcIso: input.hold.endUtcIso,
    busy: true,
    privateTitle: true,
    canonicalResourceId: input.canonicalResourceId ?? input.hold.canonicalResourceId ?? null,
  };
}

export function rentalToCalendarBlock(input: {
  reservation: RentalReservation;
  title: string;
  canonicalResourceId?: string | null;
}): CalendarBlockDraft {
  return {
    source: "rental",
    sourceId: input.reservation.reservationId,
    tenantId: input.reservation.tenantId,
    title: input.title,
    startUtcIso: input.reservation.startUtcIso,
    endUtcIso: input.reservation.endUtcIso,
    busy: true,
    privateTitle: true,
    canonicalResourceId: input.canonicalResourceId ?? null,
  };
}

export function shouldWriteCalendarBlock(status: string): boolean {
  return [
    "held",
    "pending_approval",
    "confirmed",
    "handover_ready",
    "in_use",
    "return_due",
    "in_progress",
    "checked_in",
  ].includes(status);
}
