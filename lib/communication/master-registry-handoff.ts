/**
 * Agent 3 — PKG-M0 master registry interface consumer.
 * Owns domain contribution proposals for communication.ops only.
 * Imports sealed contracts from @/lib/core/master-registry — never edits shared types.
 * No parallel registry, queue, worker, vault, or monitoring engine.
 */

import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  isCompatibleMasterRegistryContractVersion,
  getMasterEngineDescriptor,
  previewMasterRegistryContribution,
  buildMasterJobMetadata,
  gateMasterJobExecution,
  gateMasterActionRequest,
  type MasterEngineDescriptor,
  type MasterJobMetadata,
  type MasterActionRequest,
  type MasterRegistryContributionProposal,
  type MasterRegistryContributionResult,
} from "@/lib/core/master-registry";
import type { ConnectTenantBinding, ConnectRobotCapability } from "@/lib/aipify-connect/types";

export const AGENT3_MASTER_REGISTRY_HANDOFF_VERSION = "1.0.0" as const;

/** Must match sealed Agent 2 contract (1.0.0 and additive 1.1.0 compatible). */
export function assertAgent3MasterRegistryContract(): {
  ok: true;
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
} {
  if (!isCompatibleMasterRegistryContractVersion(MASTER_REGISTRY_CONTRACT_VERSION)) {
    throw new Error(
      `MASTER_REGISTRY_CONTRACT_VERSION incompatible: got ${MASTER_REGISTRY_CONTRACT_VERSION}`,
    );
  }
  return { ok: true, contractVersion: MASTER_REGISTRY_CONTRACT_VERSION };
}

/**
 * Sealed communication.ops descriptor — Agent 3 domain surface.
 * catalogReadiness/runtimeEvidence remain honest (not LIVE claims).
 */
export function getCommunicationOpsDescriptor(): MasterEngineDescriptor {
  assertAgent3MasterRegistryContract();
  const d = getMasterEngineDescriptor("communication.ops");
  if (!d) {
    throw new Error("communication.ops missing from sealed master registry");
  }
  return d;
}

/**
 * Contribution proposal for Agent 2 merge later.
 * Refines evidence paths and notes; does not mutate sealed MASTER_ENGINE_DESCRIPTORS.
 */
export function buildAgent3CommunicationOpsContribution(): MasterRegistryContributionProposal {
  const current = getCommunicationOpsDescriptor();
  return {
    proposedByAgent: "A3",
    rationale:
      "Agent 3 Support/Communication/Language/Email Studio — refine communication.ops evidence paths and fail-closed notes after Production Support gates; request optional FUTURE ids without editing shared types.",
    descriptors: [
      {
        ...current,
        version: "1.0.1",
        sourcePaths: [
          "lib/communication/",
          "lib/communication/operational-monitoring/",
          "lib/email-studio/",
          "lib/global-language-center/",
          "lib/platform-portal/support-center/",
          "lib/support-inbox/",
        ],
        dependencies: ["master.structure", "trust.action", "presence.command_center"],
        capabilities: ["knowledge", "health"],
        maxAutonomousRiskLevel: 1,
        permittedActionsSummary:
          "Support ticket-reply feature-gated; shared provider arm false; lifecycle transport off; ops push/email disarmed until owner YES. Kompis assist drafts only — never auto-send.",
        catalogReadiness: "configured",
        runtimeEvidence: "partial",
        healthClassDefault: "unknown",
        costClass: "metered_external",
        evidenceRefs: [
          "lib/communication/",
          "lib/email-studio/",
          "lib/global-language-center/",
          "docs/platform/AIPIFY_AGENT3_SUPPORT_COMMUNICATION_AUTOMATION_FINAL_COMPLETION_YES_PACK_V1.text",
          "docs/architecture/AIPIFY_AGENT_2_M0_INTERFACE_HANDOFF_V1.text",
        ],
        notes:
          "Do not claim FULL LIVE for customer/seller automation or owner push/email. Presence ops alerts reuse existing notification model — no parallel monitor.",
      },
    ],
    contractGap: {
      blocking: false,
      exactProposedChange:
        "Optional FUTURE MasterEngineId values for language.center and support.center if Agent 2 wants inventory split from communication.ops; until then keep single communication.ops ENGINE. Do not add parallel registries in Agent 3 domain.",
    },
  };
}

export function previewAgent3CommunicationOpsContribution(): MasterRegistryContributionResult {
  return previewMasterRegistryContribution(buildAgent3CommunicationOpsContribution());
}

/**
 * Prepare a communication ops job via sealed orchestration adapters.
 * Robots remain off — gateMasterJobExecution fails closed until Connect activation YES.
 */
export function prepareCommunicationOpsMasterJob(input: {
  tenantId: string;
  connectionId: string;
  installationId?: string | null;
  programId?: string | null;
  capability?: Extract<ConnectRobotCapability, "knowledge" | "health" | "integration">;
  idempotencyKey: string;
}):
  | { ok: true; metadata: MasterJobMetadata; execution: ReturnType<typeof gateMasterJobExecution> }
  | { ok: false; reason: string } {
  assertAgent3MasterRegistryContract();
  if (!input.tenantId.trim() || !input.connectionId.trim()) {
    return { ok: false, reason: "tenant_or_connection_missing" };
  }
  const binding: ConnectTenantBinding = {
    tenantId: input.tenantId.trim(),
    connectionId: input.connectionId.trim(),
    installationId: input.installationId ?? null,
    programId: input.programId ?? null,
    providerId: "api_webhooks",
  };
  const metadata = buildMasterJobMetadata({
    jobId: `communication.ops:${input.idempotencyKey}`.slice(0, 128),
    capability: input.capability ?? "health",
    binding,
    trigger: "operator_sync",
  });
  const execution = gateMasterJobExecution({
    job: metadata.connectJob,
    entitlementGranted: true,
    tenantPermissionGranted: true,
  });
  return { ok: true, metadata, execution };
}

/**
 * Gate a Support/ops action through Trust Action adapter — Level 4 prohibited.
 * arbitraryExecutionAllowed always false.
 */
export function gateCommunicationOpsAction(input: {
  actionId: string;
  actorId: string;
  tenantId: string;
  entitlementGranted: boolean;
  scope: string;
  riskLevel: 0 | 1 | 2 | 3 | 4;
  idempotencyKey: string;
  correlationId: string;
}): ReturnType<typeof gateMasterActionRequest> {
  assertAgent3MasterRegistryContract();
  const request: MasterActionRequest = {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    actionId: input.actionId,
    engineId: "communication.ops",
    actorId: input.actorId,
    tenantId: input.tenantId,
    entitlementGranted: input.entitlementGranted,
    scope: input.scope,
    riskLevel: input.riskLevel,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    deadlineAt: null,
    retryCap: 3,
    costBudgetUnits: null,
    cancellationRequested: false,
    arbitraryExecutionAllowed: false,
  };
  return gateMasterActionRequest(request);
}
