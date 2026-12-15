/**
 * PKG-M1 Platform Control Center — Master Engine Inventory (Agent 5).
 * Contract consumption only — no sealed type edits.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  buildMasterInventoryReadModelFixture,
} from "@/lib/core/master-registry";
import {
  A5_ACADEMY_CONTRACT_GAP_PROPOSAL,
  assertNoFalseHealthy,
  buildMasterEngineInventoryViewModel,
  healthClassToStatusIcon,
  previewA5MasterRegistryContributions,
} from "./index";

test("contract version matches sealed master registry 1.0.0", () => {
  const vm = buildMasterEngineInventoryViewModel();
  assert.equal(vm.contractVersion, MASTER_REGISTRY_CONTRACT_VERSION);
  assert.equal(vm.contractVersion, "1.0.0");
  assert.equal(vm.secretsExposed, false);
  assert.equal(vm.crossTenantDataExposed, false);
  assert.equal(vm.robotsActivated, false);
  assert.ok(vm.summary.total > 0);
});

test("default inventory never surfaces false healthy", () => {
  const vm = buildMasterEngineInventoryViewModel();
  assert.equal(assertNoFalseHealthy(vm.engines), true);
  for (const e of vm.engines) {
    if (
      e.runtimeEvidence === "unknown" ||
      e.runtimeEvidence === "unverified" ||
      e.runtimeEvidence === "off" ||
      e.runtimeEvidence === "partial"
    ) {
      assert.notEqual(e.healthClass, "healthy", e.id);
    }
  }
});

test("fixture overlays: unverified billing stays unknown not healthy", () => {
  const fixture = buildMasterInventoryReadModelFixture();
  const vm = buildMasterEngineInventoryViewModel(
    fixture.engines.map((e) => ({
      id: e.id,
      runtimeEvidence: e.runtimeEvidence,
      healthClass: e.healthClass,
    })),
  );
  const stripe = vm.engines.find((e) => e.id === "billing.stripe");
  assert.ok(stripe);
  assert.equal(stripe.runtimeEvidence, "unverified");
  assert.equal(stripe.healthClass, "unknown");
  assert.equal(healthClassToStatusIcon(stripe.healthClass), "status.unknown");
});

test("A5 academy contribution preview reports non-blocking contract gap", () => {
  const result = previewA5MasterRegistryContributions();
  assert.equal(result.ok, true);
  assert.equal(A5_ACADEMY_CONTRACT_GAP_PROPOSAL.proposedByAgent, "A5");
  assert.ok(A5_ACADEMY_CONTRACT_GAP_PROPOSAL.contractGap);
  assert.equal(A5_ACADEMY_CONTRACT_GAP_PROPOSAL.contractGap.blocking, false);
  assert.match(
    A5_ACADEMY_CONTRACT_GAP_PROPOSAL.contractGap.exactProposedChange,
    /academy\.certifications/,
  );
});
