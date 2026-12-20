/**
 * Booking presentation contract for a later Booking module.
 * Kompis may display authorized availability; it must not create, confirm,
 * or cancel a booking from this contract alone.
 */

export type KompisBookingSlotAvailability = "available" | "unavailable" | "unknown";

export type KompisBookingPresentationSlot = {
  id: string;
  startsAt: string;
  endsAt: string;
  label: string;
  availability: KompisBookingSlotAvailability;
};

export type KompisBookingPresentation = {
  kind: "booking_readiness";
  timezone: string;
  durationMinutes: number | null;
  locationLabel: string | null;
  priceLabel: string | null;
  slots: KompisBookingPresentationSlot[];
  canConfirm: false;
};

export function emptyBookingPresentation(timezone = "UTC"): KompisBookingPresentation {
  return {
    kind: "booking_readiness",
    timezone,
    durationMinutes: null,
    locationLabel: null,
    priceLabel: null,
    slots: [],
    canConfirm: false,
  };
}
