import assert from "node:assert/strict";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "@/lib/core/master-registry";
import {
  AGENT3_MASTER_REGISTRY_HANDOFF_VERSION,
  assertAgent3MasterRegistryContract,
  getCommunicationOpsDescriptor,
  previewAgent3CommunicationOpsContribution,
  prepareCommunicationOpsMasterJob,
  gateCommunicationOpsAction,
} from "./master-registry-handoff";

assert.equal(AGENT3_MASTER_REGISTRY_HANDOFF_VERSION, "1.0.0");
assert.equal(MASTER_REGISTRY_CONTRACT_VERSION, "1.1.0");
assert.equal(assertAgent3MasterRegistryContract().ok, true);

const desc = getCommunicationOpsDescriptor();
assert.equal(desc.id, "communication.ops");
assert.ok(desc.sourcePaths.some((p) => p.includes("lib/communication")));

const preview = previewAgent3CommunicationOpsContribution();
assert.equal(preview.ok, true);
if (preview.ok) {
  assert.ok(preview.previewIds.includes("communication.ops"));
}

const job = prepareCommunicationOpsMasterJob({
  tenantId: "tenant_comm_1",
  connectionId: "conn_comm_1",
  idempotencyKey: "ops-health-1",
  capability: "health",
});
assert.equal(job.ok, true);
if (job.ok) {
  assert.equal(job.metadata.robotsActivated, false);
  assert.equal(job.metadata.contractVersion, "1.0.0");
  assert.equal(job.execution.ok, false);
  if (!job.execution.ok) {
    assert.equal(job.execution.reason, "robots_not_activated");
  }
}

const action = gateCommunicationOpsAction({
  actionId: "support_public_reply_prepare",
  actorId: "actor_1",
  tenantId: "tenant_comm_1",
  entitlementGranted: true,
  scope: "platform_support",
  riskLevel: 1,
  idempotencyKey: "act_1",
  correlationId: "corr_1",
});
assert.equal(action.ok, true);
if (action.ok) assert.equal(action.status, "prepared");

const level4 = gateCommunicationOpsAction({
  actionId: "forbidden",
  actorId: "actor_1",
  tenantId: "tenant_comm_1",
  entitlementGranted: true,
  scope: "platform_support",
  riskLevel: 4,
  idempotencyKey: "act_4",
  correlationId: "corr_4",
});
assert.equal(level4.ok, false);
if (!level4.ok) assert.equal(level4.reason, "level_4_prohibited");

console.log("master-registry-handoff.test.ts: ok");
