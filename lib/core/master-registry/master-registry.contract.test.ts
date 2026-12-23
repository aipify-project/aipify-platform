/**
 * PKG-M0 master registry contract tests — not LIVE E2E.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect/types";
import {
  MASTER_ENGINE_DESCRIPTORS,
  MASTER_ORCHESTRATION_DESIGN,
  MASTER_REGISTRY_CONTRACT_VERSION,
  MASTER_REPORT_ENGINE_IDS,
  buildMasterInventoryReadModelFixture,
  buildMasterJobMetadata,
  gateMasterActionRequest,
  gateMasterJobExecution,
  previewMasterRegistryContribution,
  validateMasterRegistry,
} from "./index";

test("registry completeness: all report §2 IDs present exactly once", () => {
  const validation = validateMasterRegistry();
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
  assert.equal(MASTER_ENGINE_DESCRIPTORS.length, MASTER_REPORT_ENGINE_IDS.length);
  const ids = MASTER_ENGINE_DESCRIPTORS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of MASTER_REPORT_ENGINE_IDS) {
    assert.ok(ids.includes(id), `missing ${id}`);
  }
});

test("reject Level 4 autonomous and unknown dependency on contribution preview", () => {
  const bad = previewMasterRegistryContribution({
    proposedByAgent: "A4",
    rationale: "test",
    descriptors: [
      {
        id: "connect.core",
        version: "9.0.0",
        kind: "ENGINE",
        title: "Bad",
        ownerLayer: "shared_core",
        sourcePaths: ["lib/aipify-connect/"],
        dependencies: ["connect.core"],
        capabilities: ["integration"],
        maxAutonomousRiskLevel: 4,
        permittedActionsSummary: "bad",
        catalogReadiness: "unknown",
        runtimeEvidence: "unknown",
        healthClassDefault: "unknown",
        costClass: "unknown",
        evidenceRefs: [],
      },
    ],
  });
  assert.equal(bad.ok, false);
});

test("inventory never marks unverified as healthy", () => {
  const fixture = buildMasterInventoryReadModelFixture();
  const attribution = fixture.engines.find((e) => e.id === "attribution.tracking");
  assert.ok(attribution);
  assert.equal(attribution.runtimeEvidence, "unverified");
  assert.equal(attribution.healthClass, "unknown");
  assert.equal(attribution.secretsExposed, false);
  assert.equal(attribution.crossTenantDataExposed, false);

  const stripe = fixture.engines.find((e) => e.id === "billing.stripe");
  assert.ok(stripe);
  // Fixture overlay forces unverified + attempted healthy → must stay unknown
  assert.equal(stripe.runtimeEvidence, "unverified");
  assert.equal(stripe.healthClass, "unknown");

  const connect = fixture.engines.find((e) => e.id === "connect.core");
  assert.equal(connect?.healthClass, "inactive");

  const academy = fixture.engines.find((e) => e.id === "academy.certifications");
  assert.ok(academy);
  assert.equal(academy.kind, "MODULE");
  assert.notEqual(academy.healthClass, "healthy");
});

test("action gate: Level 4 and missing entitlement fail closed", () => {
  const base = {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    actionId: "act_1",
    engineId: "trust.action",
    actorId: "user_1",
    tenantId: "tenant_a",
    scope: "app",
    idempotencyKey: "idem_1",
    correlationId: "corr_1",
    deadlineAt: null,
    retryCap: 3,
    costBudgetUnits: 10,
    cancellationRequested: false,
    arbitraryExecutionAllowed: false as const,
  };
  const l4 = gateMasterActionRequest({
    ...base,
    entitlementGranted: true,
    riskLevel: 4,
  });
  assert.equal(l4.ok, false);
  if (!l4.ok) assert.equal(l4.reason, "level_4_prohibited");

  const noEnt = gateMasterActionRequest({
    ...base,
    entitlementGranted: false,
    riskLevel: 1,
  });
  assert.equal(noEnt.ok, false);
});

test("job gate compatible with Connect PKG-1: robots not activated", () => {
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
  assert.equal(MASTER_ORCHESTRATION_DESIGN.workerActivationInM0, false);
  assert.equal(MASTER_ORCHESTRATION_DESIGN.thirdQueueForbidden, true);

  const meta = buildMasterJobMetadata({
    jobId: "job_1",
    capability: "synchronization",
    binding: {
      tenantId: "tenant_a",
      connectionId: "conn_a",
      installationId: null,
      programId: null,
      providerId: "shopify",
    },
    trigger: "operator_sync",
  });
  assert.equal(meta.robotsActivated, false);
  assert.equal(meta.physicalRouting, "companion_queue_pattern");

  const gated = gateMasterJobExecution({
    job: meta.connectJob,
    entitlementGranted: true,
    tenantPermissionGranted: true,
  });
  assert.equal(gated.ok, false);
  if (!gated.ok) assert.equal(gated.reason, "robots_not_activated");
});

test("valid contribution preview succeeds for FUTURE module", () => {
  const result = previewMasterRegistryContribution({
    proposedByAgent: "A3",
    rationale: "booking reminder capability packaging later",
    descriptors: [
      {
        id: "booking.calendar",
        version: "1.0.1",
        kind: "ENGINE",
        title: "Booking & Calendar",
        ownerLayer: "app",
        sourcePaths: ["lib/appointment-booking-engine/"],
        dependencies: ["master.structure", "billing.stripe", "trust.action"],
        capabilities: ["none"],
        maxAutonomousRiskLevel: 1,
        permittedActionsSummary: "Updated note only",
        catalogReadiness: "contract_only",
        runtimeEvidence: "unverified",
        healthClassDefault: "inactive",
        costClass: "unknown",
        evidenceRefs: ["lib/appointment-booking-engine/"],
      },
    ],
  });
  assert.equal(result.ok, true);
});

console.log("master-registry.contract.test: ok");
