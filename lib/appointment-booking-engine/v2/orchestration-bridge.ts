/**
 * Agent 5 ↔ Agent 2 — booking actions through sealed master registry gates.
 * No arbitrary DB/tool execution; Level 4 prohibited.
 */

import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  gateMasterActionRequest,
  getMasterEngineDescriptor,
  previewMasterRegistryContribution,
  type MasterActionRequest,
  type MasterRegistryContributionProposal,
} from "@/lib/core/master-registry";
import type { ActionLevel } from "@/lib/trust-action/levels";
import {
  BOOKING_ENGINE_CONTRACT_ID,
  BOOKING_ENGINE_CONTRACT_VERSION,
} from "./types";

export const BOOKING_MASTER_ENGINE_ID = "booking.calendar" as const;

export function getBookingMasterEngineDescriptor() {
  return getMasterEngineDescriptor(BOOKING_MASTER_ENGINE_ID);
}

export function buildBookingActionRequest(input: {
  actionId: string;
  actorId: string;
  tenantId: string;
  riskLevel: ActionLevel;
  entitlementGranted: boolean;
  idempotencyKey: string;
  correlationId: string;
}): MasterActionRequest {
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    actionId: input.actionId,
    engineId: BOOKING_MASTER_ENGINE_ID,
    actorId: input.actorId,
    tenantId: input.tenantId,
    entitlementGranted: input.entitlementGranted,
    scope: "app",
    riskLevel: input.riskLevel,
    idempotencyKey: input.idempotencyKey,
    correlationId: input.correlationId,
    deadlineAt: null,
    retryCap: 3,
    costBudgetUnits: null,
    cancellationRequested: false,
    arbitraryExecutionAllowed: false,
  };
}

export function gateBookingAction(
  input: Parameters<typeof buildBookingActionRequest>[0],
) {
  return gateMasterActionRequest(buildBookingActionRequest(input));
}

/** Non-mutating readiness bump proposal — Agent 2 merges later. */
export const A5_BOOKING_READINESS_CONTRIBUTION: MasterRegistryContributionProposal = {
  proposedByAgent: "A5",
  rationale:
    "Operational Foundation V2 seals booking lifecycle contracts + F2 fixtures; catalog still contract/fixture until durable SQL YES.",
  descriptors: [],
  contractGap: {
    exactProposedChange: `Update booking.calendar descriptor notes/evidenceRefs to include ${BOOKING_ENGINE_CONTRACT_ID}@${BOOKING_ENGINE_CONTRACT_VERSION}, lib/appointment-booking-engine/v2/, and set catalogReadiness to "configured" only after durable overlap SQL YES — keep runtimeEvidence unverified and healthClassDefault inactive until LIVE proofs.`,
    blocking: false,
  },
};

export function previewA5BookingRegistryContribution() {
  return previewMasterRegistryContribution(A5_BOOKING_READINESS_CONTRIBUTION);
}
