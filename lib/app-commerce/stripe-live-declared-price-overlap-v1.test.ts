import assert from "node:assert/strict";
import {
  STRIPE_LIVE_DECLARED_BOOKING_RENTAL_ROW_COUNT,
  STRIPE_LIVE_DECLARED_COMMERCIAL_ROW_COUNT,
  STRIPE_LIVE_DECLARED_TOTAL_ROW_COUNT,
  summarizeDeclaredStripeLivePriceOverlapV1,
} from "./stripe-live-declared-price-overlap-v1";

const summary = summarizeDeclaredStripeLivePriceOverlapV1();

assert.equal(STRIPE_LIVE_DECLARED_COMMERCIAL_ROW_COUNT, 27);
assert.equal(STRIPE_LIVE_DECLARED_BOOKING_RENTAL_ROW_COUNT, 24);
assert.equal(STRIPE_LIVE_DECLARED_TOTAL_ROW_COUNT, 51);
assert.equal(summary.commercialRows, 27);
assert.equal(summary.bookingRentalRows, 24);
assert.equal(summary.totalManifestRows, 51);
assert.equal(summary.uniqueDeclaredPriceIds, 51);
assert.equal(summary.crossManifestOverlaps.length, 0);
assert.equal(summary.bookingRentalPriceIdsDisjointFromCommercial, true);
assert.deepEqual(summary.missingPriceIdKeys, []);
assert.equal(summary.rowsMissingPriceId, 0);
assert.equal(summary.rowsWithExplicitPriceId, 51);

console.log("stripe-live-declared-price-overlap-v1.test.ts ok");