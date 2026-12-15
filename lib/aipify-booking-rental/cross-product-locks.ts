/**
 * Cross-product collision locks — same physical object booked via Booking and Rental.
 * Shared canonical resource identity prevents double-booking across products.
 */

import type { BookableObject, RentalReservation } from "./types";
import { AIPIFY_BOOKING_PRODUCT_KEY, AIPIFY_RENTAL_PRODUCT_KEY } from "./types";
import { rentalOverlaps } from "./rental-lifecycle";

export type BookingHoldLike = {
  holdId: string;
  tenantId: string;
  objectId: string;
  canonicalResourceId?: string | null;
  startUtcIso: string;
  endUtcIso: string;
  status: string;
};

const ACTIVE_BOOKING_STATUSES = new Set([
  "held",
  "pending_approval",
  "confirmed",
  "in_progress",
  "checked_in",
]);

const ACTIVE_RENTAL_STATUSES = new Set([
  "held",
  "pending_approval",
  "confirmed",
  "handover_ready",
  "in_use",
  "return_due",
  "extension_conflict",
]);

export type CrossProductCollision = {
  kind: "booking_vs_rental" | "rental_vs_booking" | "same_product";
  canonicalResourceId: string;
  conflictingId: string;
  productKey: typeof AIPIFY_BOOKING_PRODUCT_KEY | typeof AIPIFY_RENTAL_PRODUCT_KEY;
  window: { startUtcIso: string; endUtcIso: string };
};

export type CrossProductLockResult =
  | { ok: true }
  | { ok: false; code: "cross_product_collision"; collisions: CrossProductCollision[] };

function resolveCanonical(
  objects: readonly BookableObject[],
  tenantId: string,
  objectId: string,
  fallbackCanonical?: string | null,
): string | null {
  if (fallbackCanonical) return fallbackCanonical;
  const hit = objects.find((o) => o.tenantId === tenantId && o.objectId === objectId);
  return hit?.canonicalResourceId ?? null;
}

function isActiveBooking(status: string): boolean {
  return ACTIVE_BOOKING_STATUSES.has(status);
}

function isActiveRental(status: string): boolean {
  return ACTIVE_RENTAL_STATUSES.has(status);
}

/**
 * Deny a new rental window when an active booking hold occupies the same canonical object.
 */
export function assertRentalFreeOfBookingCollisions(input: {
  tenantId: string;
  objects: readonly BookableObject[];
  candidate: Pick<RentalReservation, "assetObjectId" | "startUtcIso" | "endUtcIso" | "reservationId">;
  bookingHolds: readonly BookingHoldLike[];
}): CrossProductLockResult {
  const canonical = resolveCanonical(
    input.objects,
    input.tenantId,
    input.candidate.assetObjectId,
  );
  if (!canonical) return { ok: true };

  const shared = input.objects.some(
    (o) =>
      o.tenantId === input.tenantId &&
      o.canonicalResourceId === canonical &&
      o.sharedAcrossProducts,
  );
  // Even without sharedAcrossProducts flag, same canonical across products is locked.
  const collisions: CrossProductCollision[] = [];

  for (const hold of input.bookingHolds) {
    if (hold.tenantId !== input.tenantId) continue;
    if (!isActiveBooking(hold.status)) continue;
    const holdCanonical = resolveCanonical(
      input.objects,
      input.tenantId,
      hold.objectId,
      hold.canonicalResourceId,
    );
    if (!holdCanonical || holdCanonical !== canonical) continue;
    if (
      !rentalOverlaps(
        { startUtcIso: input.candidate.startUtcIso, endUtcIso: input.candidate.endUtcIso },
        { startUtcIso: hold.startUtcIso, endUtcIso: hold.endUtcIso },
      )
    ) {
      continue;
    }
    collisions.push({
      kind: "booking_vs_rental",
      canonicalResourceId: canonical,
      conflictingId: hold.holdId,
      productKey: AIPIFY_BOOKING_PRODUCT_KEY,
      window: { startUtcIso: hold.startUtcIso, endUtcIso: hold.endUtcIso },
    });
  }

  if (collisions.length === 0) return { ok: true };
  void shared;
  return { ok: false, code: "cross_product_collision", collisions };
}

/**
 * Deny a new booking hold when an active rental occupies the same canonical object.
 */
export function assertBookingFreeOfRentalCollisions(input: {
  tenantId: string;
  objects: readonly BookableObject[];
  candidate: BookingHoldLike;
  rentals: readonly RentalReservation[];
}): CrossProductLockResult {
  const canonical = resolveCanonical(
    input.objects,
    input.tenantId,
    input.candidate.objectId,
    input.candidate.canonicalResourceId,
  );
  if (!canonical) return { ok: true };

  const collisions: CrossProductCollision[] = [];
  for (const rental of input.rentals) {
    if (rental.tenantId !== input.tenantId) continue;
    if (!isActiveRental(rental.status)) continue;
    const rentalCanonical = resolveCanonical(
      input.objects,
      input.tenantId,
      rental.assetObjectId,
    );
    if (!rentalCanonical || rentalCanonical !== canonical) continue;
    if (
      !rentalOverlaps(
        { startUtcIso: input.candidate.startUtcIso, endUtcIso: input.candidate.endUtcIso },
        { startUtcIso: rental.startUtcIso, endUtcIso: rental.endUtcIso },
      )
    ) {
      continue;
    }
    collisions.push({
      kind: "rental_vs_booking",
      canonicalResourceId: canonical,
      conflictingId: rental.reservationId,
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      window: { startUtcIso: rental.startUtcIso, endUtcIso: rental.endUtcIso },
    });
  }

  if (collisions.length === 0) return { ok: true };
  return { ok: false, code: "cross_product_collision", collisions };
}

export function assertNoSameProductRentalOverlap(input: {
  tenantId: string;
  candidate: RentalReservation;
  existing: readonly RentalReservation[];
}): CrossProductLockResult {
  const collisions: CrossProductCollision[] = [];
  for (const other of input.existing) {
    if (other.tenantId !== input.tenantId) continue;
    if (other.reservationId === input.candidate.reservationId) continue;
    if (other.assetObjectId !== input.candidate.assetObjectId) continue;
    if (!isActiveRental(other.status)) continue;
    if (!rentalOverlaps(input.candidate, other)) continue;
    collisions.push({
      kind: "same_product",
      canonicalResourceId: other.assetObjectId,
      conflictingId: other.reservationId,
      productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      window: { startUtcIso: other.startUtcIso, endUtcIso: other.endUtcIso },
    });
  }
  if (collisions.length === 0) return { ok: true };
  return { ok: false, code: "cross_product_collision", collisions };
}
