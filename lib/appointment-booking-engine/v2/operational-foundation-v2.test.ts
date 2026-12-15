/**
 * Agent 5 Operational Foundation V2 — booking + F2 fixtures.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  BOOKING_ACTIVATION_ENABLED,
  BOOKING_DURABLE_SAFETY_VERIFIED,
  BOOKING_ENGINE_CONTRACT_VERSION,
  previewA5BookingRegistryContribution,
  runF2BookingBoundaryFixture,
} from "./index";

test("booking V2 contracts remain inactive / unverified", () => {
  assert.equal(BOOKING_ENGINE_CONTRACT_VERSION, "2.0.0");
  assert.equal(BOOKING_DURABLE_SAFETY_VERIFIED, false);
  assert.equal(BOOKING_ACTIVATION_ENABLED, false);
});

test("F2 booking boundary fixture passes without Production claims", () => {
  const report = runF2BookingBoundaryFixture();
  assert.equal(report.environment, "fixture_memory");
  assert.equal(report.runtimeEvidence, false);
  assert.equal(report.productionClaim, false);
  assert.deepEqual(
    Object.entries(report.steps).filter(([, v]) => !v),
    [],
    JSON.stringify(report.notes),
  );
});

test("A5 booking registry contribution preview is non-blocking", () => {
  const result = previewA5BookingRegistryContribution();
  assert.equal(result.ok, true);
});
