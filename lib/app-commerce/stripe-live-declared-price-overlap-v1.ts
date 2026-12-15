/**
 * Declared LIVE Stripe Price ID overlap matrix — commercial (27) + Booking/Rental (24).
 * Repo manifest authority only; LIVE retrieve is separate (stripe-live-ro-reconcile-v2.mjs).
 */

import { listStripeLiveBookingRentalRowsV1 } from "./stripe-live-booking-rental-manifest-v1";
import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "./stripe-live-owner-price-manifest-v1";

export const STRIPE_LIVE_DECLARED_COMMERCIAL_ROW_COUNT = 27;
export const STRIPE_LIVE_DECLARED_BOOKING_RENTAL_ROW_COUNT = 24;
export const STRIPE_LIVE_DECLARED_TOTAL_ROW_COUNT =
  STRIPE_LIVE_DECLARED_COMMERCIAL_ROW_COUNT + STRIPE_LIVE_DECLARED_BOOKING_RENTAL_ROW_COUNT;

function priceIdHint(id: string): string {
  if (id.length < 16) return `${id.slice(0, 6)}…`;
  return `${id.slice(0, 10)}…${id.slice(-4)}`;
}

export type DeclaredStripeLivePriceOverlapRow = {
  priceIdHint: string;
  manifestKeys: string[];
  families: string[];
};

export type SummarizeDeclaredStripeLivePriceOverlapV1 = {
  commercialRows: number;
  bookingRentalRows: number;
  totalManifestRows: number;
  rowsWithExplicitPriceId: number;
  rowsMissingPriceId: number;
  missingPriceIdKeys: string[];
  uniqueDeclaredPriceIds: number;
  crossManifestOverlaps: DeclaredStripeLivePriceOverlapRow[];
  bookingRentalPriceIdsDisjointFromCommercial: boolean;
  /** Same NOK tier amounts may appear in Booking and Rental; Price IDs must remain unique. */
  note: string;
};

export function summarizeDeclaredStripeLivePriceOverlapV1(): SummarizeDeclaredStripeLivePriceOverlapV1 {
  const commercial = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.map((r) => ({
    family: "commercial" as const,
    manifestKey: r.manifestKey,
    stripePriceId: r.stripePriceId,
  }));
  const bookingRental = listStripeLiveBookingRentalRowsV1().map((r) => ({
    family: r.family,
    manifestKey: r.manifestKey,
    stripePriceId: r.stripePriceId,
  }));
  const all = [...commercial, ...bookingRental];
  const missingPriceIdKeys = all.filter((r) => !r.stripePriceId).map((r) => r.manifestKey);

  const byPrice = new Map<string, { manifestKeys: string[]; families: string[] }>();
  for (const row of all) {
    if (!row.stripePriceId) continue;
    const existing = byPrice.get(row.stripePriceId) ?? { manifestKeys: [], families: [] };
    existing.manifestKeys.push(row.manifestKey);
    if (!existing.families.includes(row.family)) existing.families.push(row.family);
    byPrice.set(row.stripePriceId, existing);
  }

  const crossManifestOverlaps: DeclaredStripeLivePriceOverlapRow[] = [];
  for (const [priceId, meta] of byPrice.entries()) {
    if (meta.manifestKeys.length > 1) {
      crossManifestOverlaps.push({
        priceIdHint: priceIdHint(priceId),
        manifestKeys: meta.manifestKeys,
        families: meta.families,
      });
    }
  }

  const commercialIds = new Set(
    commercial.map((r) => r.stripePriceId).filter((id): id is string => Boolean(id)),
  );
  const rentalBookingIds = bookingRental.map((r) => r.stripePriceId);
  const bookingRentalPriceIdsDisjointFromCommercial = rentalBookingIds.every(
    (id) => !commercialIds.has(id),
  );

  return {
    commercialRows: commercial.length,
    bookingRentalRows: bookingRental.length,
    totalManifestRows: all.length,
    rowsWithExplicitPriceId: all.filter((r) => r.stripePriceId).length,
    rowsMissingPriceId: missingPriceIdKeys.length,
    missingPriceIdKeys,
    uniqueDeclaredPriceIds: byPrice.size,
    crossManifestOverlaps,
    bookingRentalPriceIdsDisjointFromCommercial,
    note:
      "Overlap detection is by stripePriceId across manifests. Parallel NOK amounts between Booking and Rental tiers are expected; shared Price IDs are not.",
  };
}