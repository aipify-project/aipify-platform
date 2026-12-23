import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  RENTAL_DURABLE_SCHEMA_APPLIED,
  V7_SQL_ARTIFACTS,
  V7_DURABLE_RUNTIME_CONTRACT,
  buildRentalCenterV7Response,
  buildAgent1FamilyReadinessHandoff,
  buildConsolidatedPeerPacket,
  buildConnectWixOperationalMatrix,
  bookingWritersReady,
  rentalDurableReady,
  CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
} from "./index";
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

  it("keeps rental schema fail-closed and stamps rental candidate SHA256", () => {
    assert.equal(RENTAL_DURABLE_SCHEMA_APPLIED, false);
    assert.equal(rentalDurableReady(), false);
    assert.equal(V7_SQL_ARTIFACTS.stagingRentalSchemaApplied, false);
    assert.equal(V7_SQL_ARTIFACTS.productionRentalSchemaApplied, false);
    assert.equal(V7_DURABLE_RUNTIME_CONTRACT.rentalSchemaApplied, false);
    assert.equal(V7_DURABLE_RUNTIME_CONTRACT.noBookingSqlReapply, true);
    assert.equal(V7_DURABLE_RUNTIME_CONTRACT.preserveStripe24, true);
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.rentalForwardPath),
      V7_SQL_ARTIFACTS.rentalForwardSha256,
    );
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.rentalRollbackPath),
      V7_SQL_ARTIFACTS.rentalRollbackSha256,
    );
    assert.equal(
      sha256File(V7_SQL_ARTIFACTS.rentalVerifyPath),
      V7_SQL_ARTIFACTS.rentalVerifySha256,
    );
  });

  it("exposes peer handoffs and Connect/Wix readiness without LIVE claims", () => {
    const packet = buildConsolidatedPeerPacket();
    assert.equal(packet.agent1.checkoutOpen, false);
    assert.equal(packet.agent1.stripe.total, 24);
    assert.equal(packet.agent2.publicChainFrozen, true);
    assert.equal(packet.agent2.doNotEditWebsiteKompisPublicChain, true);
    assert.equal(packet.agent4.pageStudioSurfacesRequested.length, 3);
    assert.equal(packet.runtime.OVERALL_COMPLETE, false);
    assert.equal(packet.runtime.CHECKOUT_ACTIVATED, false);
    assert.equal(packet.connectWix.robotsActivated, false);
    assert.equal(packet.connectWix.wixLiveActivationAuthorized, false);
    const matrix = buildConnectWixOperationalMatrix();
    assert.ok(matrix.remainingOwnerYes.includes("CONNECT_ROBOTS_ACTIVATION"));
    assert.ok(matrix.remainingOwnerYes.includes("WIX_CREDENTIALS"));
  });
});
