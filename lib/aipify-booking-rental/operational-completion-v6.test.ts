import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  V6_SQL_ARTIFACTS,
  V6_OPERATIONAL_COMPLETION_CONTRACT,
  buildV6OperationalSnapshot,
  buildRentalCenterResponse,
  CHECKOUT_OPEN_FOR_BOOKING_RENTAL,
  BOOKING_STRIPE_LIVE_REGISTRY,
  RENTAL_STRIPE_LIVE_REGISTRY,
} from "./index";
import { BOOKING_DURABLE_SAFETY_VERIFIED } from "@/lib/appointment-booking-engine/v2/types";

function sha256File(relPath: string): string {
  const buf = readFileSync(relPath);
  return createHash("sha256").update(buf).digest("hex");
}

describe("V6 operational completion gates", () => {
  it("keeps checkout closed and durable overlap unverified", () => {
    assert.equal(CHECKOUT_OPEN_FOR_BOOKING_RENTAL, false);
    assert.equal(BOOKING_DURABLE_SAFETY_VERIFIED, false);
    assert.equal(V6_OPERATIONAL_COMPLETION_CONTRACT.checkoutOpenDefault, false);
    assert.equal(V6_SQL_ARTIFACTS.applied, false);
  });

  it("preserves 24 Stripe bindings and marks all lanes non-operational", () => {
    assert.equal(BOOKING_STRIPE_LIVE_REGISTRY.length, 12);
    assert.equal(RENTAL_STRIPE_LIVE_REGISTRY.length, 12);
    const snap = buildV6OperationalSnapshot();
    assert.equal(snap.checkoutOpen, false);
    assert.equal(snap.lanes.every((l) => l.flags.OPERATIONAL === false), true);
    assert.equal(snap.lanes.every((l) => l.flags.OVERALL_COMPLETE === false), true);
  });

  it("rental center reports fixture mode without inventing entitlement", () => {
    const center = buildRentalCenterResponse();
    assert.equal(center.found, true);
    assert.equal(center.entitlementActive, false);
    assert.equal(center.runtimeMode, "fixture");
    assert.equal(center.stats.activeReservations, 0);
  });

  it("verifies overlap SQL candidate bytes match stamped SHA256", () => {
    assert.equal(sha256File(V6_SQL_ARTIFACTS.forwardPath), V6_SQL_ARTIFACTS.forwardSha256);
    assert.equal(sha256File(V6_SQL_ARTIFACTS.rollbackPath), V6_SQL_ARTIFACTS.rollbackSha256);
    assert.equal(sha256File(V6_SQL_ARTIFACTS.verifyPath), V6_SQL_ARTIFACTS.verifySha256);
  });
});
