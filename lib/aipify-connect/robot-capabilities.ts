/**
 * Robot capability contracts — labels on shared jobs, not separate services.
 * Reuses companion queue lease/retry patterns by reference only.
 * CONNECT_ROBOTS_ACTIVATED remains false — no worker/cron activation here.
 */

import {
  COMPANION_QUEUE_LEASE_SECONDS,
  COMPANION_QUEUE_MAX_ATTEMPTS,
} from "@/lib/app/companion/chat-queue/worker-config";
import {
  CONNECT_ROBOT_CAPABILITIES,
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_CONTRACT_SCHEMA_VERSION,
  type ConnectJobStatus,
  type ConnectRobotCapability,
  type ConnectTenantBinding,
  type ConnectTriggerType,
} from "./types";

/** Mirror companion lease defaults — do not mutate companion worker behavior. */
export const CONNECT_JOB_LEASE_SECONDS = COMPANION_QUEUE_LEASE_SECONDS;
export const CONNECT_JOB_MAX_ATTEMPTS = COMPANION_QUEUE_MAX_ATTEMPTS;
export const CONNECT_JOB_BASE_BACKOFF_MS = 2_000;
export const CONNECT_JOB_MAX_BACKOFF_MS = 300_000;

export type ConnectCapabilityPolicy = {
  capability: ConnectRobotCapability;
  /** Future packages may enable per-tenant; foundation defaults denied. */
  defaultEnabled: false;
  requiresEntitlement: true;
  requiresTenantPermission: true;
  /** Billing must stay read-only discrepancy detection. */
  financialWritesAllowed: boolean;
  /** Tracking fails closed without consent. */
  consentRequired: boolean;
  /** Knowledge must reuse Website Kompis / BDE approved sources — not a new store. */
  knowledgeReuseOnly: boolean;
  description: string;
};

export const CONNECT_CAPABILITY_POLICIES: Record<
  ConnectRobotCapability,
  ConnectCapabilityPolicy
> = {
  discovery: {
    capability: "discovery",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: false,
    description: "Authorized website/content/catalog discovery.",
  },
  knowledge: {
    capability: "knowledge",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: true,
    description:
      "Normalization/ingest via Website Kompis + BDE approved-source pipeline; public chain frozen.",
  },
  synchronization: {
    capability: "synchronization",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: false,
    description: "Incremental sync, reconciliation, deletion, retries.",
  },
  integration: {
    capability: "integration",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: false,
    description: "Connection lifecycle, API/webhook processing, credential health.",
  },
  tracking: {
    capability: "tracking",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: true,
    knowledgeReuseOnly: false,
    description: "Consent-aware attribution and conversion events.",
  },
  health: {
    capability: "health",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: false,
    description: "Operational status, failure detection, actionable alerts.",
  },
  billing: {
    capability: "billing",
    defaultEnabled: false,
    requiresEntitlement: true,
    requiresTenantPermission: true,
    financialWritesAllowed: false,
    consentRequired: false,
    knowledgeReuseOnly: false,
    description: "Read-only entitlement/billing discrepancy detection — no autonomous financial writes.",
  },
};

export type ConnectJobContract = {
  schemaVersion: typeof CONNECT_CONTRACT_SCHEMA_VERSION;
  jobId: string;
  capability: ConnectRobotCapability;
  binding: ConnectTenantBinding;
  trigger: ConnectTriggerType;
  status: ConnectJobStatus;
  attempt: number;
  maxAttempts: number;
  leaseExpiresAt: string | null;
  cancelRequested: boolean;
  deadLetter: boolean;
  rateLimitKey: string;
  /** Robots must not run while foundation activation is false. */
  activationAllowed: typeof CONNECT_ROBOTS_ACTIVATED;
  audit: {
    enqueuedAt: string;
    lastErrorCode: string | null;
  };
};

export function buildConnectJobContract(input: {
  jobId: string;
  capability: ConnectRobotCapability;
  binding: ConnectTenantBinding;
  trigger: ConnectTriggerType;
  nowIso?: string;
}): ConnectJobContract {
  const now = input.nowIso ?? new Date().toISOString();
  return {
    schemaVersion: CONNECT_CONTRACT_SCHEMA_VERSION,
    jobId: input.jobId,
    capability: input.capability,
    binding: input.binding,
    trigger: input.trigger,
    status: "queued",
    attempt: 0,
    maxAttempts: CONNECT_JOB_MAX_ATTEMPTS,
    leaseExpiresAt: null,
    cancelRequested: false,
    deadLetter: false,
    rateLimitKey: `${input.binding.tenantId}::${input.capability}::${input.binding.providerId}`,
    activationAllowed: CONNECT_ROBOTS_ACTIVATED,
    audit: { enqueuedAt: now, lastErrorCode: null },
  };
}

export type ConnectJobGateResult =
  | { ok: true }
  | {
      ok: false;
      reason:
        | "robots_not_activated"
        | "capability_default_disabled"
        | "financial_write_forbidden"
        | "consent_required"
        | "cancel_requested"
        | "max_attempts_exceeded"
        | "entitlement_required"
        | "permission_required";
    };

/**
 * Contract-level gate — always fail-closed for activation and billing writes.
 */
export function gateConnectJobExecution(input: {
  job: ConnectJobContract;
  entitlementGranted: boolean;
  tenantPermissionGranted: boolean;
  trackingConsentGranted?: boolean | null;
  requestsFinancialWrite?: boolean;
}): ConnectJobGateResult {
  if (!CONNECT_ROBOTS_ACTIVATED || !input.job.activationAllowed) {
    return { ok: false, reason: "robots_not_activated" };
  }
  const policy = CONNECT_CAPABILITY_POLICIES[input.job.capability];
  if (!policy.defaultEnabled) {
    return { ok: false, reason: "capability_default_disabled" };
  }
  if (policy.requiresEntitlement && !input.entitlementGranted) {
    return { ok: false, reason: "entitlement_required" };
  }
  if (policy.requiresTenantPermission && !input.tenantPermissionGranted) {
    return { ok: false, reason: "permission_required" };
  }
  if (input.job.cancelRequested) {
    return { ok: false, reason: "cancel_requested" };
  }
  if (input.job.attempt >= input.job.maxAttempts) {
    return { ok: false, reason: "max_attempts_exceeded" };
  }
  if (input.requestsFinancialWrite && !policy.financialWritesAllowed) {
    return { ok: false, reason: "financial_write_forbidden" };
  }
  if (policy.consentRequired && input.trackingConsentGranted !== true) {
    return { ok: false, reason: "consent_required" };
  }
  return { ok: true };
}

export function connectRetryBackoffMs(attempt: number): number {
  const exp = Math.max(0, attempt);
  const ms = CONNECT_JOB_BASE_BACKOFF_MS * 2 ** exp;
  return Math.min(ms, CONNECT_JOB_MAX_BACKOFF_MS);
}

export function listConnectRobotCapabilities(): readonly ConnectRobotCapability[] {
  return CONNECT_ROBOT_CAPABILITIES;
}
