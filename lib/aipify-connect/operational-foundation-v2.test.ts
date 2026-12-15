/**
 * Agent 5 Operational Foundation V2 — Connect PKG-2 + F3 fixtures.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { CONNECT_PKG2_CONTRACT_VERSION, CONNECT_ROBOTS_ACTIVATED } from "./index";
import { runF3ConnectBoundaryFixture } from "./f3-fixture";

test("Connect PKG-2 meta keeps robots off", () => {
  assert.equal(CONNECT_PKG2_CONTRACT_VERSION, "2.0.0");
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
});

test("F3 connect boundary fixture passes without Production claims", () => {
  const report = runF3ConnectBoundaryFixture();
  assert.equal(report.environment, "fixture_contract");
  assert.equal(report.runtimeEvidence, false);
  assert.equal(report.productionClaim, false);
  assert.equal(report.robotsActivated, false);
  assert.deepEqual(
    Object.entries(report.steps).filter(([, v]) => !v),
    [],
    JSON.stringify(report.notes),
  );
});
