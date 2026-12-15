/**
 * Operational alert cooldown / rate-limit contracts (Agent 3).
 * Fail-closed for spam; does not send. Owner-alert YES remains separate.
 */

import type { OperationalEventKey, OperationalSeverity } from "./events";
import { buildOperationalIdempotencyKey } from "./dedupe-escalate";

export const OPERATIONAL_RATE_CONTROLS_VERSION = "1.0.0" as const;

export const OPERATIONAL_COOLDOWN_MINUTES: Record<OperationalSeverity, number> = {
  critical: 15,
  warning: 60,
  informational: 240,
};

export const OPERATIONAL_MAX_ALERTS_PER_WINDOW: Record<OperationalSeverity, number> = {
  critical: 20,
  warning: 10,
  informational: 5,
};

export type OperationalRateDecision =
  | {
      ok: true;
      idempotencyKey: string;
      cooldownMinutes: number;
      windowBucket: string;
    }
  | {
      ok: false;
      reason: "cooldown_active" | "rate_limited" | "suppressed";
      idempotencyKey: string;
      retryAfterMinutes: number;
    };

export function operationalWindowBucket(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const h = String(now.getUTCHours()).padStart(2, "0");
  return `${y}${m}${d}T${h}`;
}

/**
 * Decide whether a new alert intent may be prepared.
 * `recentCountInWindow` and `lastEmittedAtIso` come from authorized store when available;
 * when unknown, allow preparation but keep outbound disarmed.
 */
export function decideOperationalAlertRate(input: {
  eventKey: OperationalEventKey;
  recordRef: string;
  severity: OperationalSeverity;
  recentCountInWindow: number | null;
  lastEmittedAtIso: string | null;
  now?: Date;
  suppressed?: boolean;
}): OperationalRateDecision {
  const now = input.now ?? new Date();
  const windowBucket = operationalWindowBucket(now);
  const idempotencyKey = buildOperationalIdempotencyKey({
    eventKey: input.eventKey,
    recordRef: input.recordRef,
    windowBucket,
  });

  if (input.suppressed) {
    return {
      ok: false,
      reason: "suppressed",
      idempotencyKey,
      retryAfterMinutes: OPERATIONAL_COOLDOWN_MINUTES[input.severity],
    };
  }

  const cooldownMs = OPERATIONAL_COOLDOWN_MINUTES[input.severity] * 60_000;
  if (input.lastEmittedAtIso) {
    const last = Date.parse(input.lastEmittedAtIso);
    if (Number.isFinite(last) && now.getTime() - last < cooldownMs) {
      return {
        ok: false,
        reason: "cooldown_active",
        idempotencyKey,
        retryAfterMinutes: Math.ceil((cooldownMs - (now.getTime() - last)) / 60_000),
      };
    }
  }

  const max = OPERATIONAL_MAX_ALERTS_PER_WINDOW[input.severity];
  if (input.recentCountInWindow != null && input.recentCountInWindow >= max) {
    return {
      ok: false,
      reason: "rate_limited",
      idempotencyKey,
      retryAfterMinutes: 60,
    };
  }

  return {
    ok: true,
    idempotencyKey,
    cooldownMinutes: OPERATIONAL_COOLDOWN_MINUTES[input.severity],
    windowBucket,
  };
}
