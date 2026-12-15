/**
 * Bounded durable orchestration design (post-M0, Agent 2).
 * Design + fail-closed helpers only — no worker/cron activation, no SQL apply.
 * Physical routing: companion claim/lease/retry; Connect jobs SQL remains PREPARED_ONLY.
 */

import {
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_SQL_CANDIDATE_PATH,
  CONNECT_SQL_CANDIDATE_STATUS,
} from "@/lib/aipify-connect";
import {
  CONNECT_JOB_BASE_BACKOFF_MS,
  CONNECT_JOB_MAX_ATTEMPTS,
  CONNECT_JOB_MAX_BACKOFF_MS,
  connectRetryBackoffMs,
} from "@/lib/aipify-connect/robot-capabilities";
import {
  COMPANION_QUEUE_LEASE_SECONDS,
  COMPANION_QUEUE_MAX_ATTEMPTS,
} from "@/lib/app/companion/chat-queue/worker-config";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";
import { MASTER_ORCHESTRATION_DESIGN } from "./orchestration";

export type DurableOrchestrationRouting = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  /** No third queue. */
  physicalQueue: "companion_claim_lease_retry";
  connectJobsTable: typeof CONNECT_SQL_CANDIDATE_STATUS;
  connectJobsSqlCandidatePath: typeof CONNECT_SQL_CANDIDATE_PATH;
  durablePersistenceVerified: typeof CONNECT_DURABLE_PERSISTENCE_VERIFIED;
  robotsActivated: typeof CONNECT_ROBOTS_ACTIVATED;
  companionLeaseSeconds: typeof COMPANION_QUEUE_LEASE_SECONDS;
  companionMaxAttempts: typeof COMPANION_QUEUE_MAX_ATTEMPTS;
  connectMaxAttempts: typeof CONNECT_JOB_MAX_ATTEMPTS;
  prerequisitesForDurableConnectQueue: readonly string[];
  activationBlockedReasons: readonly string[];
};

export function getDurableOrchestrationRouting(): DurableOrchestrationRouting {
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    physicalQueue: "companion_claim_lease_retry",
    connectJobsTable: CONNECT_SQL_CANDIDATE_STATUS,
    connectJobsSqlCandidatePath: CONNECT_SQL_CANDIDATE_PATH,
    durablePersistenceVerified: CONNECT_DURABLE_PERSISTENCE_VERIFIED,
    robotsActivated: CONNECT_ROBOTS_ACTIVATED,
    companionLeaseSeconds: COMPANION_QUEUE_LEASE_SECONDS,
    companionMaxAttempts: COMPANION_QUEUE_MAX_ATTEMPTS,
    connectMaxAttempts: CONNECT_JOB_MAX_ATTEMPTS,
    prerequisitesForDurableConnectQueue: [
      "Owner YES for docs/platform/sql-candidates/aipify_connect_core_contracts_v1.sql",
      "Apply + RPC layer for claim/complete/dead-letter",
      "Flip CONNECT_DURABLE_PERSISTENCE_VERIFIED only after evidence",
      "Separate owner YES before CONNECT_ROBOTS_ACTIVATED",
    ],
    activationBlockedReasons: [
      ...(CONNECT_ROBOTS_ACTIVATED ? [] : ["CONNECT_ROBOTS_ACTIVATED=false"]),
      ...(CONNECT_DURABLE_PERSISTENCE_VERIFIED
        ? []
        : ["CONNECT_DURABLE_PERSISTENCE_VERIFIED=false"]),
      "No worker or cron activation in Agent 2 foundation packages without owner YES",
    ],
  };
}

export type DeadLetterDecision =
  | { deadLetter: false; retryAfterMs: number; attempt: number }
  | { deadLetter: true; reason: "max_attempts" | "permanent" | "cancelled" };

/**
 * Bounded retry / dead-letter policy — event-driven, no active wait loops.
 */
export function decideDeadLetterOrRetry(input: {
  attempt: number;
  maxAttempts?: number;
  permanent?: boolean;
  cancelled?: boolean;
}): DeadLetterDecision {
  if (input.cancelled) {
    return { deadLetter: true, reason: "cancelled" };
  }
  if (input.permanent) {
    return { deadLetter: true, reason: "permanent" };
  }
  const max = input.maxAttempts ?? CONNECT_JOB_MAX_ATTEMPTS;
  if (input.attempt >= max) {
    return { deadLetter: true, reason: "max_attempts" };
  }
  return {
    deadLetter: false,
    retryAfterMs: connectRetryBackoffMs(input.attempt),
    attempt: input.attempt,
  };
}

export type CostBudgetGate =
  | { ok: true }
  | { ok: false; reason: "budget_exceeded" | "budget_required" | "deadline_passed" };

export function gateOrchestrationBudget(input: {
  costBudgetUnits: number | null;
  unitsConsumed: number;
  deadlineAt: string | null;
  nowIso?: string;
}): CostBudgetGate {
  if (input.deadlineAt) {
    const now = Date.parse(input.nowIso ?? new Date().toISOString());
    const deadline = Date.parse(input.deadlineAt);
    if (Number.isFinite(deadline) && now > deadline) {
      return { ok: false, reason: "deadline_passed" };
    }
  }
  if (input.costBudgetUnits == null) {
    // Cost caps required by design — null budget fails closed for metered work.
    return { ok: false, reason: "budget_required" };
  }
  if (input.unitsConsumed > input.costBudgetUnits) {
    return { ok: false, reason: "budget_exceeded" };
  }
  return { ok: true };
}

export const DURABLE_ORCHESTRATION_BOUNDS = {
  baseBackoffMs: CONNECT_JOB_BASE_BACKOFF_MS,
  maxBackoffMs: CONNECT_JOB_MAX_BACKOFF_MS,
  maxAttempts: CONNECT_JOB_MAX_ATTEMPTS,
  activeWaitLoopsAllowed: MASTER_ORCHESTRATION_DESIGN.activeWaitLoopsAllowed,
  thirdQueueForbidden: MASTER_ORCHESTRATION_DESIGN.thirdQueueForbidden,
  workerActivationAllowed: false,
  cronActivationAllowed: false,
} as const;
