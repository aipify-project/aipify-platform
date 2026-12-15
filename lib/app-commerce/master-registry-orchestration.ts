/**
 * Agent 1 — commercial Core/robot orchestration consumer of PKG-M0.
 * Imports sealed Master Registry only. Never activates workers/robots in M0.
 * Feature owner: PLATFORM ADMIN (contracts) + APP commercial surfaces.
 */

import {
  MASTER_ORCHESTRATION_DESIGN,
  MASTER_REGISTRY_CONTRACT_VERSION,
  isCompatibleMasterRegistryContractVersion,
  buildMasterJobMetadata,
  gateMasterActionRequest,
  gateMasterJobExecution,
  getMasterEngineDescriptor,
  type MasterActionRequest,
  type MasterActionResult,
  type MasterJobMetadata,
} from "@/lib/core/master-registry";
import type { ConnectTenantBinding, ConnectTriggerType } from "@/lib/aipify-connect/types";
import type { ActionLevel } from "@/lib/trust-action/levels";

export const AGENT1_MASTER_ORCHESTRATION_ID =
  "agent1.commercial.master_orchestration.v1" as const;

/** Engines Agent 1 coordinates commercially without forking registries. */
export const AGENT1_COMMERCIAL_ENGINE_IDS = [
  "billing.stripe",
  "commerce.cic",
  "attribution.tracking",
  "page.studio.sales_partner",
] as const;

export type Agent1CommercialEngineId = (typeof AGENT1_COMMERCIAL_ENGINE_IDS)[number];

export function assertAgent1MasterRegistryContract(): {
  ok: true;
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  workerActivationInM0: false;
  thirdQueueForbidden: true;
} {
  if (!isCompatibleMasterRegistryContractVersion(MASTER_REGISTRY_CONTRACT_VERSION)) {
    throw new Error(
      `Agent 1 requires compatible MASTER_REGISTRY_CONTRACT_VERSION (got ${MASTER_REGISTRY_CONTRACT_VERSION})`,
    );
  }
  if (MASTER_ORCHESTRATION_DESIGN.workerActivationInM0 !== false) {
    throw new Error("Agent 1 must not activate workers while M0 design forbids it");
  }
  if (MASTER_ORCHESTRATION_DESIGN.thirdQueueForbidden !== true) {
    throw new Error("Agent 1 must not introduce a third queue");
  }
  if (MASTER_ORCHESTRATION_DESIGN.activeWaitLoopsAllowed !== false) {
    throw new Error("Agent 1 must not use active wait loops");
  }
  return {
    ok: true,
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    workerActivationInM0: false,
    thirdQueueForbidden: true,
  };
}

export function resolveAgent1CommercialEngine(engineId: Agent1CommercialEngineId) {
  const descriptor = getMasterEngineDescriptor(engineId);
  if (!descriptor) {
    return { ok: false as const, reason: "engine_not_in_registry" as const };
  }
  return { ok: true as const, descriptor };
}

/**
 * Prepare a commercial Connect job via Master Registry.
 * physicalRouting stays companion_queue_pattern until Connect durable SQL YES.
 * Robots remain inactive (gateMasterJobExecution / CONNECT_ROBOTS_ACTIVATED).
 */
export function prepareAgent1CommercialJob(input: {
  jobId: string;
  capability: "billing" | "tracking" | "integration" | "health";
  binding: ConnectTenantBinding;
  trigger: ConnectTriggerType;
  entitlementGranted: boolean;
  tenantPermissionGranted: boolean;
  trackingConsentGranted?: boolean | null;
  requestsFinancialWrite?: boolean;
  nowIso?: string;
}): {
  metadata: MasterJobMetadata;
  gate: ReturnType<typeof gateMasterJobExecution>;
} {
  assertAgent1MasterRegistryContract();
  const metadata = buildMasterJobMetadata({
    jobId: input.jobId,
    capability: input.capability,
    binding: input.binding,
    trigger: input.trigger,
    nowIso: input.nowIso,
  });
  const gate = gateMasterJobExecution({
    job: metadata.connectJob,
    entitlementGranted: input.entitlementGranted,
    tenantPermissionGranted: input.tenantPermissionGranted,
    trackingConsentGranted: input.trackingConsentGranted,
    requestsFinancialWrite: input.requestsFinancialWrite === true,
  });
  return { metadata, gate };
}

/**
 * Gate entitlement / commercial actions before Core writers.
 * Level 4 prohibited; entitlement required; no arbitrary execution.
 */
export function gateAgent1CommercialAction(input: {
  actionId: string;
  engineId: Agent1CommercialEngineId;
  actorId: string;
  tenantId: string;
  entitlementGranted: boolean;
  scope: string;
  riskLevel: ActionLevel;
  idempotencyKey: string;
  correlationId: string;
  deadlineAt?: string | null;
  retryCap?: number;
  costBudgetUnits?: number | null;
  cancellationRequested?: boolean;
}): MasterActionResult {
  assertAgent1MasterRegistryContract();
  const request: MasterActionRequest = {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    actionId: input.actionId,
    engineId: input.engineId,
    actorId: input.actorId,
    tenantId: input.tenantId,
    entitlementGranted: input.entitlementGranted,
    scope: input.scope,
    riskLevel: input.riskLevel,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    deadlineAt: input.deadlineAt ?? null,
    retryCap: input.retryCap ?? 3,
    costBudgetUnits: input.costBudgetUnits ?? null,
    cancellationRequested: input.cancellationRequested === true,
    arbitraryExecutionAllowed: false,
  };
  return gateMasterActionRequest(request);
}

/**
 * Verified-payment → entitlement path stays prepared-only until Stripe/YES gates open.
 * Never claims LIVE charge or robot execution from this helper.
 */
export function prepareAgent1VerifiedPaymentEntitlementAction(input: {
  actionId: string;
  actorId: string;
  tenantId: string;
  entitlementGranted: boolean;
  idempotencyKey: string;
  correlationId: string;
}): MasterActionResult {
  return gateAgent1CommercialAction({
    actionId: input.actionId,
    engineId: "billing.stripe",
    actorId: input.actorId,
    tenantId: input.tenantId,
    entitlementGranted: input.entitlementGranted,
    scope: "app.commerce.entitlement",
    riskLevel: 3,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
  });
}
