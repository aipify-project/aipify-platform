/**
 * Project booking reservations onto existing calendar-management types.
 * No duplicate calendar store — metadata projection only.
 */

import type { CalendarEvent } from "@/lib/calendar-management/types";
import type { BookingReservation } from "./types";

export type BookingCalendarProjection = {
  source: "appointment_booking_engine_v2";
  reservationId: string;
  tenantId: string;
  event: CalendarEvent;
};

/**
 * Map a confirmed/hold reservation to a calendar event shape for unified display.
 * Does not write to calendar_events tables.
 */
export function projectReservationToCalendarEvent(
  reservation: BookingReservation,
  input?: { title?: string; ownerUserId?: string | null },
): BookingCalendarProjection {
  const status =
    reservation.status === "confirmed"
      ? "confirmed"
      : reservation.status === "cancelled" || reservation.status === "expired"
        ? "cancelled"
        : reservation.status === "pending_payment"
          ? "awaiting_approval"
          : "pending";

  return {
    source: "appointment_booking_engine_v2",
    reservationId: reservation.reservationId,
    tenantId: reservation.tenantId,
    event: {
      id: `booking:${reservation.reservationId}`,
      event_number: null,
      title: input?.title ?? `Booking ${reservation.serviceId}`,
      description: "",
      event_type: "booking",
      status,
      owner_user_id: input?.ownerUserId ?? null,
      created_by: null,
      department_id: null,
      domain_id: null,
      related_module_key: "appointments",
      business_pack_key: null,
      location: null,
      starts_at: reservation.range.startUtcIso,
      ends_at: reservation.range.endUtcIso,
      all_day: false,
      requires_approval: reservation.paymentRequired && !reservation.paymentVerified,
      recurrence_rule: null,
      created_at: reservation.createdAtIso,
    },
  };
}
