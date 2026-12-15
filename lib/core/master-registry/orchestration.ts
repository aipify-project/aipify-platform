/**
 * Shared orchestration contracts — adapters over Connect + Trust Action.
 * No worker/cron activation. Companion runtime behavior unchanged.
 * Queue recommendation: reuse companion claim/lease/retry; Connect durable SQL
 * remains PREPARED_ONLY (see Connect YES pack) — no third queue.
 */

import {
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  type ConnectRobotCapability,
  type ConnectTenantBinding,
  type ConnectTriggerType,
} from "@/lib/aipify-connect/types";
import {
  buildConnectJobContract,
  gateConnectJobExecution,
  type ConnectJobContract,
} from "@/lib/aipify-connect/robot-capabilities";
import {
  admitConnectProviderEvent,
  type AdmitConnectEventInput,
  type AdmitConnectEventResult,
  type ConnectProviderEventEnvelope,
} from "@/lib/aipify-connect/event-envelope";
import type { ActionLevel } from "@/lib/trust-action/levels";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";

export type MasterActionRequest = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  actionId: string;
  engineId: string;
  actorId: string;
  /** Derived from authenticated connection/actor — never from external payload alone. */
  tenantId: string;
  entitlementGranted: boolean;
  scope: string;
  riskLevel: ActionLevel;
  idempotencyKey: string;
  correlationId: string;
  deadlineAt: string | null;
  retryCap: number;
  costBudgetUnits: number | null;
  cancellationRequested: boolean;
  /** Arbitrary tool/DB execution is never permitted via this contract. */
  arbitraryExecutionAllowed: false;
};

export type MasterActionResult =
  | {
      ok: true;
      actionId: string;
      correlationId: string;
      status: "prepared" | "approved_pending" | "completed_readonly";
    }
  | {
      ok: false;
      actionId: string;
      correlationId: string;
      reason:
        | "level_4_prohibited"
        | "entitlement_denied"
        | "cancellation"
        | "fail_closed"
        | "robots_not_activated"
        | "arbitrary_execution_forbidden";
    };

export function gateMasterActionRequest(
  request: MasterActionRequest,
): MasterActionResult {
  if (request.arbitraryExecutionAllowed !== false) {
    return {
      ok: false,
      actionId: request.actionId,
      correlationId: request.correlationId,
      reason: "arbitrary_execution_forbidden",
    };
  }
  if (request.riskLevel >= 4) {
    return {
      ok: false,
      actionId: request.actionId,
      correlationId: request.correlationId,
      reason: "level_4_prohibited",
    };
  }
  if (!request.entitlementGranted) {
    return {
      ok: false,
      actionId: request.actionId,
      correlationId: request.correlationId,
      reason: "entitlement_denied",
    };
  }
  if (request.cancellationRequested) {
    return {
      ok: false,
      actionId: request.actionId,
      correlationId: request.correlationId,
      reason: "cancellation",
    };
  }
  return {
    ok: true,
    actionId: request.actionId,
    correlationId: request.correlationId,
    status: "prepared",
  };
}

export type MasterJobMetadata = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  capability: ConnectRobotCapability;
  binding: ConnectTenantBinding;
  trigger: ConnectTriggerType;
  connectJob: ConnectJobContract;
  physicalRouting: "companion_queue_pattern" | "connect_jobs_table_prepared_only";
  robotsActivated: typeof CONNECT_ROBOTS_ACTIVATED;
  durablePersistenceVerified: typeof CONNECT_DURABLE_PERSISTENCE_VERIFIED;
};

/**
 * Build shared job metadata. Always routes conceptually to companion claim/lease pattern;
 * Connect jobs table remains prepared-only until SQL YES + RPC layer.
 */
export function buildMasterJobMetadata(input: {
  jobId: string;
  capability: ConnectRobotCapability;
  binding: ConnectTenantBinding;
  trigger: ConnectTriggerType;
  nowIso?: string;
}): MasterJobMetadata {
  const connectJob = buildConnectJobContract({
    jobId: input.jobId,
    capability: input.capability,
    binding: input.binding,
    trigger: input.trigger,
    nowIso: input.nowIso,
  });
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    capability: input.capability,
    binding: input.binding,
    trigger: input.trigger,
    connectJob,
    physicalRouting: CONNECT_DURABLE_PERSISTENCE_VERIFIED
      ? "connect_jobs_table_prepared_only"
      : "companion_queue_pattern",
    robotsActivated: CONNECT_ROBOTS_ACTIVATED,
    durablePersistenceVerified: CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  };
}

export function gateMasterJobExecution(input: {
  job: ConnectJobContract;
  entitlementGranted: boolean;
  tenantPermissionGranted: boolean;
  trackingConsentGranted?: boolean | null;
  requestsFinancialWrite?: boolean;
}): ReturnType<typeof gateConnectJobExecution> {
  return gateConnectJobExecution(input);
}

export function admitMasterProviderEvent(
  input: AdmitConnectEventInput,
): AdmitConnectEventResult {
  return admitConnectProviderEvent(input);
}

export type { ConnectProviderEventEnvelope };

/** Orchestration design notes for consumers (not executable activation). */
export const MASTER_ORCHESTRATION_DESIGN = {
  eventDrivenScheduling: true,
  activeWaitLoopsAllowed: false,
  boundedRetries: true,
  deadLetterSupportedInContract: true,
  costCapsRequired: true,
  workerActivationInM0: false,
  cronActivationInM0: false,
  thirdQueueForbidden: true,
  recommendedPhysicalRouting:
    "Reuse companion claim/lease/retry RPCs for execution; Connect connect_jobs SQL candidate remains PREPARED_ONLY until owner YES + RPCs.",
  connectSqlCandidatePath:
    "docs/platform/sql-candidates/aipify_connect_core_contracts_v1.sql",
} as const;
