/**
 * Disarmed orchestration adapter interfaces (Operational Foundation V2).
 * Fixture adapters are explicitly non-durable — never represent in-memory as LIVE persistence.
 * Physical routing remains companion claim/lease; Connect jobs SQL PREPARED_ONLY.
 */

import { CONNECT_DURABLE_PERSISTENCE_VERIFIED } from "@/lib/aipify-connect";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";
import {
  decideDeadLetterOrRetry,
  gateOrchestrationBudget,
} from "./durable-orchestration";

export type OrchestrationClock = {
  nowIso(): string;
  advanceMs(ms: number): void;
};

export type OrchestrationJobRecord = {
  jobId: string;
  tenantId: string;
  engineId: string;
  idempotencyKey: string;
  correlationId: string;
  attempt: number;
  fenceToken: string | null;
  leasedUntil: string | null;
  status:
    | "queued"
    | "leased"
    | "completed"
    | "cancelled"
    | "dead_letter"
    | "rejected";
  deadlineAt: string | null;
  costBudgetUnits: number | null;
  unitsConsumed: number;
  payloadKind: string;
};

export type AdmissionInput = {
  jobId: string;
  tenantId: string;
  engineId: string;
  idempotencyKey: string;
  correlationId: string;
  entitlementGranted: boolean;
  approvalGranted: boolean;
  costBudgetUnits: number | null;
  deadlineAt: string | null;
  payloadKind: string;
};

export type AdmissionResult =
  | { ok: true; job: OrchestrationJobRecord }
  | {
      ok: false;
      reason:
        | "entitlement_denied"
        | "approval_required"
        | "budget_required"
        | "budget_exceeded"
        | "deadline_passed"
        | "persistence_unverified"
        | "duplicate_idempotency"
        | "robots_disarmed";
    };

export type ClaimLeaseInput = {
  workerId: string;
  leaseSeconds: number;
};

export type ClaimLeaseResult =
  | { ok: true; job: OrchestrationJobRecord; fenceToken: string }
  | {
      ok: false;
      reason: "empty" | "persistence_unverified" | "robots_disarmed";
    };

export type CompleteJobInput = {
  jobId: string;
  fenceToken: string;
  unitsConsumed: number;
};

export type FailJobInput = {
  jobId: string;
  fenceToken: string;
  permanent?: boolean;
  cancelled?: boolean;
};

/** Domain adapter contract — handlers owned by lane agents; A2 owns the shell. */
export type MasterOrchestrationPersistenceAdapter = {
  readonly kind: "fixture_memory" | "companion_rpc" | "connect_sql_prepared";
  readonly durable: boolean;
  admit(input: AdmissionInput, clock: OrchestrationClock): AdmissionResult;
  claim(
    input: ClaimLeaseInput,
    clock: OrchestrationClock,
  ): ClaimLeaseResult;
  complete(
    input: CompleteJobInput,
    clock: OrchestrationClock,
  ): { ok: true } | { ok: false; reason: "fence_mismatch" | "not_found" };
  fail(
    input: FailJobInput,
    clock: OrchestrationClock,
  ): {
    ok: true;
    decision: ReturnType<typeof decideDeadLetterOrRetry>;
  } | { ok: false; reason: "fence_mismatch" | "not_found" };
  getByIdempotency(
    tenantId: string,
    idempotencyKey: string,
  ): OrchestrationJobRecord | null;
};

export function createFakeClock(startIso = "2026-12-15T12:00:00.000Z"): OrchestrationClock {
  let ms = Date.parse(startIso);
  return {
    nowIso: () => new Date(ms).toISOString(),
    advanceMs: (delta) => {
      ms += delta;
    },
  };
}

/**
 * In-memory fixture adapter — durable=false always.
 * Must never be used to claim production durability.
 */
export function createFixtureMemoryAdapter(options?: {
  robotsDisarmed?: boolean;
  requireDurableFlag?: boolean;
}): MasterOrchestrationPersistenceAdapter {
  const robotsDisarmed = options?.robotsDisarmed ?? true;
  const requireDurableFlag = options?.requireDurableFlag ?? true;
  const byId = new Map<string, OrchestrationJobRecord>();
  const byIdempotency = new Map<string, string>();

  function persistenceBlocked(): boolean {
    if (!requireDurableFlag) return false;
    return !CONNECT_DURABLE_PERSISTENCE_VERIFIED;
  }

  return {
    kind: "fixture_memory",
    durable: false,
    admit(input, clock) {
      if (robotsDisarmed) {
        return { ok: false, reason: "robots_disarmed" };
      }
      if (persistenceBlocked()) {
        return { ok: false, reason: "persistence_unverified" };
      }
      if (!input.entitlementGranted) {
        return { ok: false, reason: "entitlement_denied" };
      }
      if (!input.approvalGranted) {
        return { ok: false, reason: "approval_required" };
      }
      const budget = gateOrchestrationBudget({
        costBudgetUnits: input.costBudgetUnits,
        unitsConsumed: 0,
        deadlineAt: input.deadlineAt,
        nowIso: clock.nowIso(),
      });
      if (!budget.ok) {
        return {
          ok: false,
          reason:
            budget.reason === "deadline_passed"
              ? "deadline_passed"
              : budget.reason === "budget_exceeded"
                ? "budget_exceeded"
                : "budget_required",
        };
      }
      const idemKey = `${input.tenantId}:${input.idempotencyKey}`;
      const existingId = byIdempotency.get(idemKey);
      if (existingId) {
        const existing = byId.get(existingId);
        if (existing) {
          return { ok: false, reason: "duplicate_idempotency" };
        }
      }
      const job: OrchestrationJobRecord = {
        jobId: input.jobId,
        tenantId: input.tenantId,
        engineId: input.engineId,
        idempotencyKey: input.idempotencyKey,
        correlationId: input.correlationId,
        attempt: 0,
        fenceToken: null,
        leasedUntil: null,
        status: "queued",
        deadlineAt: input.deadlineAt,
        costBudgetUnits: input.costBudgetUnits,
        unitsConsumed: 0,
        payloadKind: input.payloadKind,
      };
      byId.set(job.jobId, job);
      byIdempotency.set(idemKey, job.jobId);
      return { ok: true, job };
    },
    claim(input, clock) {
      if (robotsDisarmed) {
        return { ok: false, reason: "robots_disarmed" };
      }
      if (persistenceBlocked()) {
        return { ok: false, reason: "persistence_unverified" };
      }
      const next = [...byId.values()].find((j) => j.status === "queued");
      if (!next) return { ok: false, reason: "empty" };
      const fenceToken = `fence_${input.workerId}_${next.jobId}_${next.attempt + 1}`;
      const leased: OrchestrationJobRecord = {
        ...next,
        status: "leased",
        attempt: next.attempt + 1,
        fenceToken,
        leasedUntil: new Date(
          Date.parse(clock.nowIso()) + input.leaseSeconds * 1000,
        ).toISOString(),
      };
      byId.set(leased.jobId, leased);
      return { ok: true, job: leased, fenceToken };
    },
    complete(input) {
      const job = byId.get(input.jobId);
      if (!job) return { ok: false, reason: "not_found" };
      if (job.fenceToken !== input.fenceToken) {
        return { ok: false, reason: "fence_mismatch" };
      }
      byId.set(input.jobId, {
        ...job,
        status: "completed",
        unitsConsumed: job.unitsConsumed + input.unitsConsumed,
        fenceToken: null,
        leasedUntil: null,
      });
      return { ok: true };
    },
    fail(input) {
      const job = byId.get(input.jobId);
      if (!job) return { ok: false, reason: "not_found" };
      if (job.fenceToken !== input.fenceToken) {
        return { ok: false, reason: "fence_mismatch" };
      }
      const decision = decideDeadLetterOrRetry({
        attempt: job.attempt,
        permanent: input.permanent,
        cancelled: input.cancelled,
      });
      if (decision.deadLetter) {
        byId.set(input.jobId, {
          ...job,
          status: input.cancelled ? "cancelled" : "dead_letter",
          fenceToken: null,
          leasedUntil: null,
        });
      } else {
        byId.set(input.jobId, {
          ...job,
          status: "queued",
          fenceToken: null,
          leasedUntil: null,
        });
      }
      return { ok: true, decision };
    },
    getByIdempotency(tenantId, idempotencyKey) {
      const id = byIdempotency.get(`${tenantId}:${idempotencyKey}`);
      return id ? byId.get(id) ?? null : null;
    },
  };
}

export const ORCHESTRATION_ADAPTER_CONTRACT = {
  contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
  thirdQueueForbidden: true,
  physicalQueue: "companion_claim_lease_retry" as const,
  connectJobsTable: "PREPARED_ONLY_NOT_APPLIED" as const,
  fixtureMemoryNeverDurable: true,
  workerActivationAllowed: false,
  cronActivationAllowed: false,
} as const;
