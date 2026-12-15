/**
 * Cross-domain job/action/result contracts for A1/A3/A4/A5 (Agent 2 owned).
 * Truthful metrics distinguish actual vs estimated vs unknown — never invent LIVE.
 */

import { MASTER_REGISTRY_CONTRACT_VERSION, type MasterEngineId } from "./types";
import type { KompisAllowlistedAction } from "./kompis-capability-bridge";

export type MetricTruth = "actual" | "estimated" | "unknown";

export type OperationalMetricReading = {
  key: string;
  value: number | null;
  truth: MetricTruth;
  /** When truth is unknown/estimated, value must not be presented as LIVE fact. */
  displayHint: "show_value" | "show_unverified" | "show_estimated";
};

export function buildOperationalMetric(input: {
  key: string;
  value: number | null;
  truth: MetricTruth;
}): OperationalMetricReading {
  if (input.truth === "unknown" || input.value == null) {
    return {
      key: input.key,
      value: input.value,
      truth: input.truth === "unknown" || input.value == null ? "unknown" : input.truth,
      displayHint: "show_unverified",
    };
  }
  if (input.truth === "estimated") {
    return {
      key: input.key,
      value: input.value,
      truth: "estimated",
      displayHint: "show_estimated",
    };
  }
  return {
    key: input.key,
    value: input.value,
    truth: "actual",
    displayHint: "show_value",
  };
}

export type DomainJobContract = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  producerAgent: "A1" | "A2" | "A3" | "A4" | "A5";
  consumerAgent: "A1" | "A2" | "A3" | "A4" | "A5";
  schemaId: string;
  schemaVersion: string;
  engineId: MasterEngineId;
  tenantBindingRequired: true;
  idempotencyRequired: true;
  riskApprovalRequired: boolean;
  failureSemantics: "fail_closed" | "retry_then_dead_letter";
  dependencies: readonly string[];
};

export type DomainActionResultContract = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  action: KompisAllowlistedAction | string;
  status:
    | "prepared"
    | "approved_pending"
    | "fixture_ok"
    | "blocked_missing_sql"
    | "blocked_missing_credentials"
    | "blocked_disarmed"
    | "failed";
  environment: "contract" | "fixture" | "sandbox" | "production";
  runtimeEvidence: "verified" | "partial" | "unverified" | "unknown" | "off";
  notes: readonly string[];
};

export const CROSS_DOMAIN_JOB_CONTRACTS: readonly DomainJobContract[] = [
  {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    producerAgent: "A2",
    consumerAgent: "A4",
    schemaId: "kompis.website.publish_chain",
    schemaVersion: "1.0.0",
    engineId: "website.cms",
    tenantBindingRequired: true,
    idempotencyRequired: true,
    riskApprovalRequired: true,
    failureSemantics: "fail_closed",
    dependencies: [
      "trust.action",
      "kompis.bedrift",
      "website.cms",
      "Owner YES for live publish credentials if external",
    ],
  },
  {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    producerAgent: "A5",
    consumerAgent: "A2",
    schemaId: "booking.reservation_chain",
    schemaVersion: "1.0.0",
    engineId: "booking.calendar",
    tenantBindingRequired: true,
    idempotencyRequired: true,
    riskApprovalRequired: true,
    failureSemantics: "fail_closed",
    dependencies: ["booking.calendar", "billing.stripe", "trust.action", "A1 payment verify"],
  },
  {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    producerAgent: "A5",
    consumerAgent: "A2",
    schemaId: "connect.knowledge_ingest_chain",
    schemaVersion: "1.0.0",
    engineId: "connect.core",
    tenantBindingRequired: true,
    idempotencyRequired: true,
    riskApprovalRequired: true,
    failureSemantics: "retry_then_dead_letter",
    dependencies: [
      "connect.core",
      "docs/platform/sql-candidates/aipify_connect_core_contracts_v1.sql YES",
      "business.dna approved source",
    ],
  },
  {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    producerAgent: "A1",
    consumerAgent: "A2",
    schemaId: "commercial.purchase_entitlement_chain",
    schemaVersion: "1.0.0",
    engineId: "global.checkout",
    tenantBindingRequired: true,
    idempotencyRequired: true,
    riskApprovalRequired: true,
    failureSemantics: "fail_closed",
    dependencies: [
      "global.checkout",
      "billing.stripe",
      "attribution.tracking",
      "Wix case 3000519850 — no billing bypass",
    ],
  },
  {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    producerAgent: "A2",
    consumerAgent: "A3",
    schemaId: "ops.job_control_center_chain",
    schemaVersion: "1.0.0",
    engineId: "presence.command_center",
    tenantBindingRequired: true,
    idempotencyRequired: true,
    riskApprovalRequired: true,
    failureSemantics: "retry_then_dead_letter",
    dependencies: [
      "companion.runtime claim/lease",
      "presence.command_center",
      "communication.ops alert intent (disarmed)",
    ],
  },
] as const;

export type ActivationPrerequisite = {
  id: string;
  required: true;
  status: "missing" | "prepared" | "approved";
  description: string;
};

export function getRuntimeActivationSequence(): {
  sequence: readonly string[];
  prerequisites: readonly ActivationPrerequisite[];
  cannotRunUntil: readonly string[];
} {
  return {
    sequence: [
      "1. Merge Agent 2 V2 interface (this package)",
      "2. Domains consume sealed 1.1.0 exports",
      "3. Owner YES for Connect durable SQL candidate (if Connect queue needed)",
      "4. Apply SQL + RPC claim/complete/dead-letter — evidence before flipping persistence flag",
      "5. Separate owner YES before CONNECT_ROBOTS_ACTIVATED",
      "6. Separate YES for Stripe LIVE / outbound send / external credentials",
      "7. Control Center read models consume actual|estimated|unknown metrics",
    ],
    prerequisites: [
      {
        id: "connect_sql_yes",
        required: true,
        status: "prepared",
        description:
          "docs/platform/sql-candidates/aipify_connect_core_contracts_v1.sql — PREPARED_ONLY",
      },
      {
        id: "robots_activation_yes",
        required: true,
        status: "missing",
        description: "CONNECT_ROBOTS_ACTIVATED remains false",
      },
      {
        id: "stripe_live_yes",
        required: true,
        status: "missing",
        description: "No Stripe LIVE bind / settlement without exact owner YES",
      },
      {
        id: "agent3_pr_973",
        required: true,
        status: "missing",
        description:
          "PR #973 (Agent 3 communication.ops handoff) was CONFLICTING at V2 start — A3 owns reconcile",
      },
    ],
    cannotRunUntil: [
      "Durable Connect SQL applied + verified",
      "CONNECT_ROBOTS_ACTIVATED owner YES",
      "External credentials activated under separate YES",
      "Outbound communication send YES (Agent 3)",
    ],
  };
}
