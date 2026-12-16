import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  V7_SQL_ARTIFACTS,
  V7_DURABLE_RUNTIME_CONTRACT,
  buildRentalCenterV7Response,
  buildAgent1FamilyReadinessHandoff,
  bookingWritersReady,
  CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
} from "./index";
// V7_SQL_ARTIFACTS.stagingOverlapApplied set after Staging Token A
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

function sha256File(relPath: string): string {
  return createHash("sha256").update(readFileSync(relPath)).digest("hex");
}

describe("V7 durable runtime activation gates", () => {
  it("keeps checkout closed after writers applied on Staging+Production", () => {
    assert.equal(CHECKOUT_OPEN_FOR_BOOKING_RENTAL, false);
    assert.equal(BOOKING_DURABLE_SAFETY_VERIFIED, true);
    assert.equal(BOOKING_V2_DURABLE_WRITERS_APPLIED, true);
    assert.equal(bookingWritersReady(), true);
    assert.equal(V7_SQL_ARTIFACTS.stagingOverlapApplied, true);
    assert.equal(V7_SQL_ARTIFACTS.stagingWritersApplied, true);
    assert.equal(V7_SQL_ARTIFACTS.productionWritersApplied, true);
    assert.equal(V7_DURABLE_RUNTIME_CONTRACT.noFixtureAsLive, true);
  });

  it("preserves 24 Stripe bindings and family independence", () => {
    assert.equal(BOOKING_STRIPE_LIVE_REGISTRY.length, 12);
    assert.equal(RENTAL_STRIPE_LIVE_REGISTRY.length, 12);
    const handoff = buildAgent1FamilyReadinessHandoff();
    assert.equal(handoff.stripe.total, 24);
    assert.equal(handoff.bookingCanProgressBeforeRental, true);
    assert.equal(handoff.checkoutOpen, false);
    assert.ok(!handoff.families.booking.blockers.includes("v7_writer_rpcs_not_applied"));
    assert.ok(handoff.families.rental.blockers.includes("rental_durable_schema_missing"));
  });

  it("rental center labels fixture and zeros stats (not LIVE)", () => {
    const center = buildRentalCenterV7Response();
    assert.equal(center.evidenceSource, "fixture_explicit");
    assert.equal(center.runtimeMode, "durable_blocked");
    assert.equal(center.available, false);
    assert.equal(center.stats.activeReservations, 0);
    assert.equal(center.stats.assets, 0);
    assert.equal(center.stats.returnDue, 0);
    assert.equal(center.stats.maintenance, 0);
    assert.ok(Array.isArray(center.policies));
    assert.ok(center.blockers.includes("rental_durable_schema_missing"));
  });

  it("verifies V7 writer SQL candidate SHA256 stamps", () => {
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.writersForwardPath),
      V7_SQL_ARTIFACTS.writersForwardSha256,
    );
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.writersRollbackPath),
      V7_SQL_ARTIFACTS.writersRollbackSha256,
    );
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.writersVerifyPath),
      V7_SQL_ARTIFACTS.writersVerifySha256,
    );
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.overlapForwardPath),
      V7_SQL_ARTIFACTS.overlapForwardSha256,
    );
  });
});
