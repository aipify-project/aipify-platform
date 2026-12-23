/**
 * F1–F5 cross-domain fixtures (contract/sandbox only — never production PASS).
 * Agent 2 consolidates compatibility; lane handlers remain owned by A1/A3/A4/A5.
 */

import { CONNECT_DURABLE_PERSISTENCE_VERIFIED, CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect";
import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";
import { proposeKompisDomainCall } from "./kompis-capability-bridge";
import { runFixtureOrchestrationCycle } from "./orchestration-runtime";
import {
  buildOperationalMetric,
  CROSS_DOMAIN_JOB_CONTRACTS,
  type DomainActionResultContract,
} from "./cross-domain-contracts";
import { getMasterEngineDescriptor } from "./descriptors";

export type FixtureFlowId = "F1" | "F2" | "F3" | "F4" | "F5";

export type FixtureFlowReport = {
  flow: FixtureFlowId;
  title: string;
  environment: "fixture";
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  stepsOk: boolean;
  /** Never true when durable SQL or external credentials missing for production claims. */
  productionPass: false;
  sandboxPass: boolean;
  blockedReasons: readonly string[];
  results: readonly DomainActionResultContract[];
  metrics: ReturnType<typeof buildOperationalMetric>[];
};

function blockedDurable(): string[] {
  const reasons: string[] = [];
  if (!CONNECT_DURABLE_PERSISTENCE_VERIFIED) {
    reasons.push("CONNECT_DURABLE_PERSISTENCE_VERIFIED=false");
  }
  if (!CONNECT_ROBOTS_ACTIVATED) {
    reasons.push("CONNECT_ROBOTS_ACTIVATED=false");
  }
  return reasons;
}

function result(
  partial: Omit<DomainActionResultContract, "contractVersion" | "environment" | "runtimeEvidence"> & {
    runtimeEvidence?: DomainActionResultContract["runtimeEvidence"];
  },
): DomainActionResultContract {
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    environment: "fixture",
    runtimeEvidence: partial.runtimeEvidence ?? "unverified",
    ...partial,
  };
}

/** F1 Kompis → approval → website draft → preview → publish propose → proof/rollback propose */
export function runFixtureF1(): FixtureFlowReport {
  const blocked = blockedDurable();
  const draft = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f1_draft",
    action: "website.draft_prepare",
    engineId: "website.cms",
    tenantId: "tenant_fixture",
    actorId: "owner_fixture",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 2,
    scope: "website.publish",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f1_draft_1",
    correlationId: "corr_f1",
    costBudgetUnits: 5,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const preview = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f1_preview",
    action: "website.preview_request",
    engineId: "website.cms",
    tenantId: "tenant_fixture",
    actorId: "owner_fixture",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 1,
    scope: "website.preview",
    scopeExpiresAt: null,
    idempotencyKey: "f1_preview_1",
    correlationId: "corr_f1",
    costBudgetUnits: 1,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const publish = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f1_publish",
    action: "website.publish_propose",
    engineId: "website.cms",
    tenantId: "tenant_fixture",
    actorId: "owner_fixture",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 3,
    scope: "website.publish",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f1_publish_1",
    correlationId: "corr_f1",
    costBudgetUnits: 10,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const rollback = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f1_rollback",
    action: "website.rollback_propose",
    engineId: "website.cms",
    tenantId: "tenant_fixture",
    actorId: "owner_fixture",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 3,
    scope: "website.rollback",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f1_rollback_1",
    correlationId: "corr_f1",
    costBudgetUnits: 10,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });

  const stepsOk = draft.ok && preview.ok && publish.ok && rollback.ok;
  return {
    flow: "F1",
    title: "Kompis scoped website draft/preview/publish/rollback propose",
    environment: "fixture",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    stepsOk,
    productionPass: false,
    sandboxPass: stepsOk,
    blockedReasons: [
      ...blocked,
      "Live publish proof requires Website CMS RPC + runtime delivery YES",
    ],
    results: [
      result({
        action: "website.draft_prepare",
        status: draft.ok ? "fixture_ok" : "failed",
        notes: [draft.ok ? draft.status : draft.reason],
      }),
      result({
        action: "website.preview_request",
        status: preview.ok ? "fixture_ok" : "failed",
        notes: [preview.ok ? preview.status : preview.reason],
      }),
      result({
        action: "website.publish_propose",
        status: publish.ok ? "approved_pending" : "failed",
        notes: [
          publish.ok ? "executionAllowed=false" : publish.reason,
          "A4 owns CMS handlers",
        ],
      }),
      result({
        action: "website.rollback_propose",
        status: rollback.ok ? "approved_pending" : "failed",
        notes: [rollback.ok ? "executionAllowed=false" : rollback.reason],
      }),
    ],
    metrics: [
      buildOperationalMetric({
        key: "f1.proposals_ok",
        value: stepsOk ? 4 : 0,
        truth: "actual",
      }),
      buildOperationalMetric({
        key: "f1.live_publish_proof",
        value: null,
        truth: "unknown",
      }),
    ],
  };
}

/** F2 Booking → availability → reservation propose (payment optional / A1). */
export function runFixtureF2(): FixtureFlowReport {
  const avail = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f2_avail",
    action: "booking.availability_read",
    engineId: "booking.calendar",
    tenantId: "tenant_fixture",
    actorId: "staff_fixture",
    role: "staff",
    entitlementGranted: true,
    riskLevel: 0,
    scope: "booking.read",
    scopeExpiresAt: null,
    idempotencyKey: "f2_avail_1",
    correlationId: "corr_f2",
    costBudgetUnits: 1,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const reserve = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f2_reserve",
    action: "booking.reservation_propose",
    engineId: "booking.calendar",
    tenantId: "tenant_fixture",
    actorId: "staff_fixture",
    role: "staff",
    entitlementGranted: true,
    riskLevel: 2,
    scope: "booking.write",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f2_reserve_1",
    correlationId: "corr_f2",
    costBudgetUnits: 3,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const stepsOk = avail.ok && reserve.ok;
  const booking = getMasterEngineDescriptor("booking.calendar");
  return {
    flow: "F2",
    title: "Booking availability + reservation propose",
    environment: "fixture",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    stepsOk,
    productionPass: false,
    sandboxPass: stepsOk,
    blockedReasons: [
      ...blockedDurable(),
      `booking.catalogReadiness=${booking?.catalogReadiness ?? "unknown"}`,
      "Atomic reservation + payment verify owned by A5/A1 — not activated here",
    ],
    results: [
      result({
        action: "booking.availability_read",
        status: avail.ok ? "fixture_ok" : "failed",
        notes: [avail.ok ? avail.status : avail.reason],
      }),
      result({
        action: "booking.reservation_propose",
        status: reserve.ok ? "approved_pending" : "failed",
        notes: [reserve.ok ? "executionAllowed=false" : reserve.reason],
      }),
    ],
    metrics: [
      buildOperationalMetric({
        key: "f2.reservation_live",
        value: null,
        truth: "unknown",
      }),
    ],
  };
}

/** F3 Connect install → event → knowledge refresh authorized propose */
export function runFixtureF3(): FixtureFlowReport {
  const knowledge = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f3_knowledge",
    action: "knowledge.refresh_authorized",
    engineId: "business.dna",
    tenantId: "tenant_fixture",
    actorId: "admin_fixture",
    role: "admin",
    entitlementGranted: true,
    riskLevel: 2,
    scope: "knowledge.refresh",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f3_knowledge_1",
    correlationId: "corr_f3",
    costBudgetUnits: 4,
    vacationMode: "standard",
    approvedKnowledgeSourceId: "bde_source_fixture_1",
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const cycle = runFixtureOrchestrationCycle({
    admission: {
      jobId: "f3_sync_job",
      tenantId: "tenant_fixture",
      engineId: "connect.core",
      idempotencyKey: "f3_sync_1",
      correlationId: "corr_f3",
      entitlementGranted: true,
      approvalGranted: true,
      costBudgetUnits: 5,
      deadlineAt: "2026-12-16T12:00:00.000Z",
      payloadKind: "connect.sync",
    },
  });
  const orchOk = cycle.steps.every((s) => s.ok);
  const stepsOk = knowledge.ok && orchOk;
  return {
    flow: "F3",
    title: "Connect sync fixture + authorized knowledge refresh propose",
    environment: "fixture",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    stepsOk,
    productionPass: false,
    sandboxPass: stepsOk,
    blockedReasons: [
      ...blockedDurable(),
      "Connect vault/test + signed event path requires A5 credentials YES",
      "Fixture memory adapter is not durable persistence",
    ],
    results: [
      result({
        action: "knowledge.refresh_authorized",
        status: knowledge.ok ? "approved_pending" : "failed",
        notes: [knowledge.ok ? "executionAllowed=false" : knowledge.reason],
      }),
      result({
        action: "connect.sync_checkpoint_read",
        status: orchOk ? "fixture_ok" : "blocked_disarmed",
        notes: cycle.steps.map((s) => (s.ok ? s.phase : s.reason)),
        runtimeEvidence: "unverified",
      }),
    ],
    metrics: [
      buildOperationalMetric({
        key: "f3.durable_queue",
        value: 0,
        truth: "actual",
      }),
    ],
  };
}

/** F4 Purchase → entitlement read (payment verify stays A1). */
export function runFixtureF4(): FixtureFlowReport {
  const entitlement = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f4_entitlement",
    action: "commercial.entitlement_read",
    engineId: "global.checkout",
    tenantId: "tenant_fixture",
    actorId: "owner_fixture",
    role: "owner",
    entitlementGranted: true,
    riskLevel: 0,
    scope: "commercial.read",
    scopeExpiresAt: null,
    idempotencyKey: "f4_ent_1",
    correlationId: "corr_f4",
    costBudgetUnits: 1,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  return {
    flow: "F4",
    title: "Commercial entitlement read + purchase chain contract",
    environment: "fixture",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    stepsOk: entitlement.ok,
    productionPass: false,
    sandboxPass: entitlement.ok,
    blockedReasons: [
      "Verified payment + invoice/receipt intent owned by A1/A3",
      "Wix case 3000519850 pending — no billing bypass",
      "Duplicate/refund handling not executed in fixture",
    ],
    results: [
      result({
        action: "commercial.entitlement_read",
        status: entitlement.ok ? "fixture_ok" : "failed",
        notes: [entitlement.ok ? entitlement.status : entitlement.reason],
      }),
      result({
        action: "commercial.purchase_chain",
        status: "blocked_missing_credentials",
        notes: ["Stripe LIVE bind requires owner YES"],
      }),
    ],
    metrics: [
      buildOperationalMetric({
        key: "f4.commission_eligible",
        value: null,
        truth: "unknown",
      }),
    ],
  };
}

/** F5 Job admission → lease → handler → DLQ path → Control Center metric */
export function runFixtureF5(): FixtureFlowReport {
  const okCycle = runFixtureOrchestrationCycle({
    admission: {
      jobId: "f5_job_ok",
      tenantId: "tenant_fixture",
      engineId: "presence.command_center",
      idempotencyKey: "f5_ok_1",
      correlationId: "corr_f5",
      entitlementGranted: true,
      approvalGranted: true,
      costBudgetUnits: 8,
      deadlineAt: "2026-12-16T12:00:00.000Z",
      payloadKind: "ops.job",
    },
  });
  const dlqCycle = runFixtureOrchestrationCycle({
    admission: {
      jobId: "f5_job_dlq",
      tenantId: "tenant_fixture",
      engineId: "presence.command_center",
      idempotencyKey: "f5_dlq_1",
      correlationId: "corr_f5_dlq",
      entitlementGranted: true,
      approvalGranted: true,
      costBudgetUnits: 8,
      deadlineAt: "2026-12-16T12:00:00.000Z",
      payloadKind: "ops.job",
    },
    forceFail: true,
  });
  const alert = proposeKompisDomainCall({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    proposalId: "f5_alert",
    action: "ops.alert_intent_prepare",
    engineId: "presence.command_center",
    tenantId: "tenant_fixture",
    actorId: "admin_fixture",
    role: "admin",
    entitlementGranted: true,
    riskLevel: 2,
    scope: "ops.alert",
    scopeExpiresAt: "2026-12-16T12:00:00.000Z",
    idempotencyKey: "f5_alert_1",
    correlationId: "corr_f5",
    costBudgetUnits: 2,
    vacationMode: "standard",
    approvedKnowledgeSourceId: null,
    arbitraryExecutionAllowed: false,
    externalSendRequested: false,
    frozenPublicChainEditRequested: false,
  });
  const stepsOk =
    okCycle.steps.every((s) => s.ok) &&
    dlqCycle.steps.every((s) => s.ok) &&
    alert.ok;
  return {
    flow: "F5",
    title: "Job admission/lease/complete + dead-letter + alert intent",
    environment: "fixture",
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    stepsOk,
    productionPass: false,
    sandboxPass: stepsOk,
    blockedReasons: [
      ...blockedDurable(),
      "Control Center LIVE metrics owned by A3",
      "Outbound alert send disarmed",
    ],
    results: [
      result({
        action: "ops.job_complete",
        status: okCycle.steps.every((s) => s.ok) ? "fixture_ok" : "failed",
        notes: okCycle.steps.map((s) => (s.ok ? s.phase : s.reason)),
      }),
      result({
        action: "ops.job_dead_letter",
        status: dlqCycle.steps.every((s) => s.ok) ? "fixture_ok" : "failed",
        notes: dlqCycle.steps.map((s) => (s.ok ? s.phase : s.reason)),
      }),
      result({
        action: "ops.alert_intent_prepare",
        status: alert.ok ? "approved_pending" : "failed",
        notes: [alert.ok ? "executionAllowed=false" : alert.reason],
      }),
    ],
    metrics: [
      buildOperationalMetric({
        key: "f5.jobs_completed_fixture",
        value: 1,
        truth: "actual",
      }),
      buildOperationalMetric({
        key: "f5.control_center_alerts_sent",
        value: null,
        truth: "unknown",
      }),
    ],
  };
}

export function runAllCrossDomainFixtures(): {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  productionPass: false;
  flows: FixtureFlowReport[];
  compatibilityMatrix: {
    flow: FixtureFlowId;
    schemaId: string;
    sandboxPass: boolean;
    productionPass: false;
  }[];
  anyFalseProductionClaim: false;
} {
  const flows = [
    runFixtureF1(),
    runFixtureF2(),
    runFixtureF3(),
    runFixtureF4(),
    runFixtureF5(),
  ];
  const schemas = CROSS_DOMAIN_JOB_CONTRACTS;
  return {
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    productionPass: false,
    flows,
    compatibilityMatrix: flows.map((f, i) => ({
      flow: f.flow,
      schemaId: schemas[i]?.schemaId ?? `flow_${f.flow}`,
      sandboxPass: f.sandboxPass,
      productionPass: false as const,
    })),
    anyFalseProductionClaim: false,
  };
}
