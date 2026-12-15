/**
 * Operational alert cooldown + rate limits (prepare-time).
 * Does not send. Compatible with future Aipify Connect robot monitoring via tags.
 * Not a parallel monitoring engine — wraps the same Presence ops path.
 */

import type { OperationalEventKey, OperationalSeverity } from "./events";
import { getCanonicalCommunicationSource } from "@/lib/communication/canonical-communication-sources";

export type OperationalRateLimitPolicy = {
  /** Minimum seconds between identical idempotency keys. */
  cooldownSeconds: number;
  /** Max prepared alerts per eventKey per window. */
  maxPerWindow: number;
  windowSeconds: number;
};

export const DEFAULT_OPERATIONAL_RATE_LIMITS: Record<
  OperationalSeverity,
  OperationalRateLimitPolicy
> = {
  critical: { cooldownSeconds: 60, maxPerWindow: 30, windowSeconds: 3600 },
  warning: { cooldownSeconds: 300, maxPerWindow: 20, windowSeconds: 3600 },
  informational: { cooldownSeconds: 900, maxPerWindow: 10, windowSeconds: 3600 },
};

export type OperationalRateLimitMemory = {
  /** idempotencyKey → last prepared epoch ms */
  lastByKey: Map<string, number>;
  /** `${eventKey}:${windowBucket}` → count */
  counts: Map<string, number>;
};

export function createOperationalRateLimitMemory(): OperationalRateLimitMemory {
  return { lastByKey: new Map(), counts: new Map() };
}

function windowBucket(nowMs: number, windowSeconds: number): string {
  return String(Math.floor(nowMs / (windowSeconds * 1000)));
}

export type OperationalRateLimitDecision =
  | { ok: true; policy: OperationalRateLimitPolicy }
  | {
      ok: false;
      reason: "cooldown_active" | "rate_limited";
      retryAfterSeconds: number;
      policy: OperationalRateLimitPolicy;
    };

/**
 * Evaluate and optionally record a prepare attempt.
 * Pass record=false for dry-run checks.
 */
export function evaluateOperationalRateLimit(input: {
  memory: OperationalRateLimitMemory;
  eventKey: OperationalEventKey;
  severity: OperationalSeverity;
  idempotencyKey: string;
  nowMs?: number;
  record?: boolean;
}): OperationalRateLimitDecision {
  const policy = DEFAULT_OPERATIONAL_RATE_LIMITS[input.severity];
  const now = input.nowMs ?? Date.now();
  const last = input.memory.lastByKey.get(input.idempotencyKey);
  if (typeof last === "number") {
    const elapsed = Math.floor((now - last) / 1000);
    if (elapsed < policy.cooldownSeconds) {
      return {
        ok: false,
        reason: "cooldown_active",
        retryAfterSeconds: policy.cooldownSeconds - elapsed,
        policy,
      };
    }
  }

  const bucket = `${input.eventKey}:${windowBucket(now, policy.windowSeconds)}`;
  const count = input.memory.counts.get(bucket) ?? 0;
  if (count >= policy.maxPerWindow) {
    return {
      ok: false,
      reason: "rate_limited",
      retryAfterSeconds: policy.windowSeconds,
      policy,
    };
  }

  if (input.record !== false) {
    input.memory.lastByKey.set(input.idempotencyKey, now);
    input.memory.counts.set(bucket, count + 1);
  }
  return { ok: true, policy };
}

/** Actionable operator payload — no secrets, safe for Platform UI / Connect. */
export type OperationalActionableError = {
  code: string;
  summary: string;
  nextAction: string;
  recordHref: string;
  severity: OperationalSeverity;
  eventKey: OperationalEventKey;
  connectMonitorTag: string;
  retryAfterSeconds: number | null;
};

export function buildOperationalActionableError(input: {
  code: string;
  summary: string;
  nextAction: string;
  recordHref: string;
  severity: OperationalSeverity;
  eventKey: OperationalEventKey;
  retryAfterSeconds?: number | null;
}): OperationalActionableError {
  const canon = getCanonicalCommunicationSource("operational_monitoring");
  return {
    code: input.code.slice(0, 64),
    summary: input.summary.slice(0, 280),
    nextAction: input.nextAction.slice(0, 280),
    recordHref: input.recordHref,
    severity: input.severity,
    eventKey: input.eventKey,
    connectMonitorTag: canon?.connectMonitorTag ?? "comm.ops_monitor",
    retryAfterSeconds: input.retryAfterSeconds ?? null,
  };
}
