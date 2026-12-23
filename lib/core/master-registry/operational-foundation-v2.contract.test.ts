/**
 * Operational Foundation V2 — contract/fixture tests only (not LIVE).
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
} from "@/lib/aipify-connect";
import {
  MASTER_ENGINE_DESCRIPTORS,
  MASTER_ENGINE_KINDS,
  MASTER_REGISTRY_CONTRACT_VERSION,
  ORCHESTRATION_ADAPTER_CONTRACT,
  createDisarmedOrchestrationRuntime,
  getDurableOrchestrationRouting,
  getRuntimeActivationSequence,
  proposeKompisDomainCall,
  runAllCrossDomainFixtures,
  runFixtureOrchestrationCycle,
  runOrchestrationAdmission,
  validateMasterRegistry,
} from "./index";

test("V2 contract version and CAPABILITY kind sealed", () => {
  assert.equal(MASTER_REGISTRY_CONTRACT_VERSION, "1.1.0");
  assert.ok(MASTER_ENGINE_KINDS.includes("CAPABILITY"));
  const validation = validateMasterRegistry();
  assert.equal(validation.ok, true, JSON.stringify(validation.issues));
});

test("reconciled contributions present with stable IDs", () => {
  const ids = new Set(MASTER_ENGINE_DESCRIPTORS.map((d) => d.id));
  for (const id of [
    "commercial.packages",
    "product.catalog",
    "sales_partner.commercial",
    "global.checkout",
    "academy.certifications",
  ]) {
    assert.ok(ids.has(id as never), `missing ${id}`);
  }
  const cic = MASTER_ENGINE_DESCRIPTORS.find((d) => d.id === "commerce.cic");
  assert.equal(cic?.version, "1.0.1");
});

test("disarmed runtime rejects admission by default", () => {
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
  assert.equal(CONNECT_DURABLE_PERSISTENCE_VERIFIED, false);
  const runtime = createDisarmedOrchestrationRuntime();
  const result = runOrchestrationAdmission(runtime, {
    jobId: "j1",
    tenantId: "t1",
    engineId: "connect.core",
    idempotencyKey: "idem",
    correlationId: "c1",
    entitlementGranted: true,
    approvalGranted: true,
    costBudgetUnits: 5,
    deadlineAt: null,
    payloadKind: "test",
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "robots_disarmed");
});

test("fixture cycle completes without claiming durable/LIVE", () => {
  const cycle = runFixtureOrchestrationCycle({
    admission: {
      jobId: "fx1",
      tenantId: "t1",
      engineId: "presence.command_center",
      idempotencyKey: "fx_idem",
      correlationId: "c_fx",
      entitlementGranted: true,
      approvalGranted: true,
      costBudgetUnits: 3,
      deadlineAt: "2026-12-16T00:00:00.000Z",
      payloadKind: "ops",
    },
  });
  assert.equal(cycle.environment, "fixture");
  assert.equal(cycle.durable, false);
  assert.equal(cycle.adapterContract.fixtureMemoryNeverDurable, true);
  assert.equal(ORCHESTRATION_ADAPTER_CONTRACT.workerActivationAllowed, false);
  assert.ok(cycle.steps.every((s) => s.ok));
  const routing = getDurableOrchestrationRouting();
  assert.equal(routing.physicalQueue, "companion_claim_lease_retry");
  assert.equal(routing.robotsActivated, false);
});

test("Kompis bridge: vacation and L4 fail closed; proposal≠execution", () => {
  const vacation = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "p_vac",
    action: "website.publish_propose",
    engineId: "website.cms",
    tenantId: "t1",
    actorId: "u1",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 3,
    scope: "website.publish",
    scopeExpiresAt: "2026-12-20T00:00:00.000Z",
    idempotencyKey: "vac1",
    correlationId: "c",
    costBudgetUnits: 5,
    vacationMode: "vacation",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  assert.equal(vacation.ok, false);
  if (!vacation.ok) assert.equal(vacation.reason, "vacation_blocks_action");

  const l4 = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "p_l4",
    action: "website.publish_propose",
    engineId: "website.cms",
    tenantId: "t1",
    actorId: "u1",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 4,
    scope: "website.publish",
    scopeExpiresAt: null,
    idempotencyKey: "l4",
    correlationId: "c",
    costBudgetUnits: 5,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  assert.equal(l4.ok, false);

  const ok = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "p_ok",
    action: "website.draft_prepare",
    engineId: "website.cms",
    tenantId: "t1",
    actorId: "u1",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 2,
    scope: "website.draft",
    scopeExpiresAt: "2026-12-20T00:00:00.000Z",
    idempotencyKey: "ok1",
    correlationId: "c",
    costBudgetUnits: 5,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.executionAllowed, false);
});

test("F1–F5 fixtures: sandbox may pass; productionPass always false", () => {
  const all = runAllCrossDomainFixtures();
  assert.equal(all.productionPass, false);
  assert.equal(all.anyFalseProductionClaim, false);
  assert.equal(all.flows.length, 5);
  for (const flow of all.flows) {
    assert.equal(flow.productionPass, false);
    assert.equal(flow.environment, "fixture");
    assert.equal(flow.sandboxPass, flow.stepsOk);
  }
  assert.ok(all.flows.every((f) => f.stepsOk), "fixture steps should pass");
  const activation = getRuntimeActivationSequence();
  assert.ok(activation.cannotRunUntil.length >= 3);
  assert.ok(
    activation.prerequisites.some((p) => p.id === "agent3_pr_973"),
  );
});

console.log("operational-foundation-v2.contract.test: ok");
