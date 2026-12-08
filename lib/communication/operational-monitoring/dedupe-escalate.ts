import type { OperationalEventKey, OperationalSeverity } from "./events";

export type OperationalDedupeKeyInput = {
  eventKey: OperationalEventKey;
  /** Opaque record / incident ref from Core — never PII. */
  recordRef: string;
  /** Optional window bucket (e.g. hour) for soft dedupe. */
  windowBucket?: string;
};

export function buildOperationalIdempotencyKey(input: OperationalDedupeKeyInput): string {
  const recordRef = input.recordRef.trim().slice(0, 128) || "unknown";
  const bucket = (input.windowBucket ?? "open").trim().slice(0, 64);
  return `ops-monitor:${input.eventKey}:${recordRef}:${bucket}`;
}

export type OperationalEscalationPolicy = {
  /** Escalate if unresolved after this many minutes. */
  escalateAfterMinutes: number;
  escalateToSeverity: OperationalSeverity;
  /** Re-notify channels on escalation. */
  channels: ReadonlyArray<"platform" | "push" | "email">;
};

export const DEFAULT_OPERATIONAL_ESCALATION: Record<
  OperationalSeverity,
  OperationalEscalationPolicy
> = {
  critical: {
    escalateAfterMinutes: 30,
    escalateToSeverity: "critical",
    channels: ["platform", "push", "email"],
  },
  warning: {
    escalateAfterMinutes: 240,
    escalateToSeverity: "critical",
    channels: ["platform", "email"],
  },
  informational: {
    escalateAfterMinutes: 1440,
    escalateToSeverity: "warning",
    channels: ["platform"],
  },
};

export function shouldEscalateOperationalAlert(input: {
  severity: OperationalSeverity;
  createdAtIso: string;
  acknowledgedAtIso: string | null;
  resolvedAtIso: string | null;
  now?: Date;
}): boolean {
  if (input.resolvedAtIso || input.acknowledgedAtIso) return false;
  const created = Date.parse(input.createdAtIso);
  if (!Number.isFinite(created)) return false;
  const now = (input.now ?? new Date()).getTime();
  const policy = DEFAULT_OPERATIONAL_ESCALATION[input.severity];
  return now - created >= policy.escalateAfterMinutes * 60_000;
}
