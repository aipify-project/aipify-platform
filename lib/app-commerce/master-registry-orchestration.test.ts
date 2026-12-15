import assert from "node:assert/strict";
import {
  AGENT1_COMMERCIAL_ENGINE_IDS,
  assertAgent1MasterRegistryContract,
  gateAgent1CommercialAction,
  prepareAgent1CommercialJob,
  prepareAgent1VerifiedPaymentEntitlementAction,
  resolveAgent1CommercialEngine,
} from "./master-registry-orchestration";
import {
  AGENT1_PROPOSED_ENGINE_IDS,
  previewAgent1MasterRegistryContribution,
  reportAgent1MasterRegistryContractGap,
} from "./master-registry-contribution";
import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect/types";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "@/lib/core/master-registry";

{
  const gate = assertAgent1MasterRegistryContract();
  assert.equal(gate.contractVersion, "1.1.0");
  assert.equal(gate.workerActivationInM0, false);
  assert.equal(CONNECT_ROBOTS_ACTIVATED, false);
}

for (const id of AGENT1_COMMERCIAL_ENGINE_IDS) {
  const resolved = resolveAgent1CommercialEngine(id);
  assert.equal(resolved.ok, true, id);
}

{
  const { metadata, gate } = prepareAgent1CommercialJob({
    jobId: "job_a1_billing_1",
    capability: "billing",
    binding: {
      tenantId: "tenant_a",
      connectionId: "conn_a",
      installationId: null,
      programId: null,
      providerId: "stripe",
    },
    trigger: "entitlement_change_readonly",
    entitlementGranted: true,
    tenantPermissionGranted: true,
    requestsFinancialWrite: false,
  });
  assert.equal(metadata.contractVersion, MASTER_REGISTRY_CONTRACT_VERSION);
  assert.equal(metadata.physicalRouting, "companion_queue_pattern");
  assert.equal(metadata.robotsActivated, false);
  assert.equal(gate.ok, false);
}

{
  const denied = prepareAgent1VerifiedPaymentEntitlementAction({
    actionId: "ent_1",
    actorId: "user_1",
    tenantId: "tenant_a",
    entitlementGranted: false,
    idempotencyKey: "idem_1",
    correlationId: "corr_1",
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.reason, "entitlement_denied");

  const prepared = prepareAgent1VerifiedPaymentEntitlementAction({
    actionId: "ent_2",
    actorId: "user_1",
    tenantId: "tenant_a",
    entitlementGranted: true,
    idempotencyKey: "idem_2",
    correlationId: "corr_2",
  });
  assert.equal(prepared.ok, true);
  if (prepared.ok) assert.equal(prepared.status, "prepared");
}

{
  const level4 = gateAgent1CommercialAction({
    actionId: "bad",
    engineId: "billing.stripe",
    actorId: "u",
    tenantId: "t",
    entitlementGranted: true,
    scope: "app",
    riskLevel: 4,
    idempotencyKey: "i",
    correlationId: "c",
  });
  assert.equal(level4.ok, false);
  if (!level4.ok) assert.equal(level4.reason, "level_4_prohibited");
}

{
  const preview = previewAgent1MasterRegistryContribution();
  assert.equal(preview.ok, true, JSON.stringify(preview));
  if (preview.ok) {
    assert.ok(preview.previewIds.includes("billing.stripe"));
    assert.ok(preview.previewIds.includes("page.studio.sales_partner"));
  }
  const gap = reportAgent1MasterRegistryContractGap();
  assert.equal(gap.blocking, false);
  assert.equal(gap.proposedEngineIds.length, AGENT1_PROPOSED_ENGINE_IDS.length);
  assert.match(gap.exactProposedChange, /commercial\.packages/);
  assert.match(gap.exactProposedChange, /global\.checkout/);
}

console.log("master-registry-orchestration.test.ts: ok");
