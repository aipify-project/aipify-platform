/**
 * Shared Kompis Bedrift capability/action bridge (Agent 2).
 * Allowlisted typed domain calls only — proposal separated from execution.
 * No arbitrary tool/DB, no outbound send, no frozen public-chain edits.
 */

import type { ActionLevel } from "@/lib/trust-action/levels";
import { aiExecutionProhibited } from "@/lib/trust-action/levels";
import type { QuietHoursMode } from "@/lib/presence/quiet-hours";
import { MASTER_REGISTRY_CONTRACT_VERSION, type MasterEngineId } from "./types";
import { gateMasterActionRequest } from "./orchestration";

export const KOMPIS_BRIDGE_CONTRACT_VERSION = MASTER_REGISTRY_CONTRACT_VERSION;

/** Allowlisted domain call kinds — handlers remain owned by lane agents. */
export const KOMPIS_ALLOWLISTED_ACTIONS = [
  "website.draft_prepare",
  "website.preview_request",
  "website.publish_propose",
  "website.rollback_propose",
  "knowledge.refresh_authorized",
  "booking.availability_read",
  "booking.reservation_propose",
  "connect.sync_checkpoint_read",
  "commercial.entitlement_read",
  "ops.alert_intent_prepare",
] as const;

export type KompisAllowlistedAction = (typeof KOMPIS_ALLOWLISTED_ACTIONS)[number];

export type KompisDomainCallProposal = {
  contractVersion: typeof KOMPIS_BRIDGE_CONTRACT_VERSION;
  proposalId: string;
  action: KompisAllowlistedAction;
  engineId: MasterEngineId;
  tenantId: string;
  actorId: string;
  role: "owner" | "admin" | "support" | "staff" | "read_only";
  entitlementGranted: boolean;
  riskLevel: ActionLevel;
  scope: string;
  scopeExpiresAt: string | null;
  idempotencyKey: string;
  correlationId: string;
  costBudgetUnits: number | null;
  vacationMode: QuietHoursMode | "standard";
  /** Knowledge refresh must cite approved source pipeline — never private crawl. */
  approvedKnowledgeSourceId: string | null;
  arbitraryExecutionAllowed: false;
  externalSendRequested: false;
  frozenPublicChainEditRequested: false;
};

export type KompisDomainCallResult =
  | {
      ok: true;
      status: "proposed" | "approved_pending_execution" | "readonly_completed";
      proposalId: string;
      correlationId: string;
      executionAllowed: false;
      audit: KompisBridgeAuditRecord;
    }
  | {
      ok: false;
      proposalId: string;
      correlationId: string;
      reason:
        | "action_not_allowlisted"
        | "role_denied"
        | "entitlement_denied"
        | "level_4_prohibited"
        | "vacation_blocks_action"
        | "scope_expired"
        | "budget_required"
        | "knowledge_source_required"
        | "external_send_forbidden"
        | "frozen_chain_edit_forbidden"
        | "arbitrary_execution_forbidden"
        | "trust_gate_failed";
      audit: KompisBridgeAuditRecord;
    };

export type KompisBridgeAuditRecord = {
  at: string;
  proposalId: string;
  action: string;
  tenantId: string;
  actorId: string;
  outcome: "proposed" | "rejected" | "readonly";
  reason?: string;
};

const WRITE_ACTIONS = new Set<KompisAllowlistedAction>([
  "website.draft_prepare",
  "website.publish_propose",
  "website.rollback_propose",
  "knowledge.refresh_authorized",
  "booking.reservation_propose",
  "ops.alert_intent_prepare",
]);

const READ_ONLY_ROLES = new Set(["read_only"]);

export function isKompisAllowlistedAction(
  value: string,
): value is KompisAllowlistedAction {
  return (KOMPIS_ALLOWLISTED_ACTIONS as readonly string[]).includes(value);
}

/**
 * Propose a Kompis domain call. Never executes side effects.
 * Execution requires a separate approved Trust Action path under owner YES.
 */
export function proposeKompisDomainCall(
  proposal: KompisDomainCallProposal,
  nowIso = new Date().toISOString(),
): KompisDomainCallResult {
  const baseAudit: KompisBridgeAuditRecord = {
    at: nowIso,
    proposalId: proposal.proposalId,
    action: proposal.action,
    tenantId: proposal.tenantId,
    actorId: proposal.actorId,
    outcome: "rejected",
  };

  if (!isKompisAllowlistedAction(proposal.action)) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "action_not_allowlisted",
      audit: { ...baseAudit, reason: "action_not_allowlisted" },
    };
  }
  if (proposal.arbitraryExecutionAllowed !== false) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "arbitrary_execution_forbidden",
      audit: { ...baseAudit, reason: "arbitrary_execution_forbidden" },
    };
  }
  if (proposal.externalSendRequested !== false) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "external_send_forbidden",
      audit: { ...baseAudit, reason: "external_send_forbidden" },
    };
  }
  if (proposal.frozenPublicChainEditRequested !== false) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "frozen_chain_edit_forbidden",
      audit: { ...baseAudit, reason: "frozen_chain_edit_forbidden" },
    };
  }
  if (aiExecutionProhibited(proposal.riskLevel)) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "level_4_prohibited",
      audit: { ...baseAudit, reason: "level_4_prohibited" },
    };
  }
  if (!proposal.entitlementGranted) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "entitlement_denied",
      audit: { ...baseAudit, reason: "entitlement_denied" },
    };
  }
  if (READ_ONLY_ROLES.has(proposal.role) && WRITE_ACTIONS.has(proposal.action)) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "role_denied",
      audit: { ...baseAudit, reason: "role_denied" },
    };
  }
  if (
    proposal.vacationMode === "vacation" &&
    WRITE_ACTIONS.has(proposal.action) &&
    proposal.riskLevel >= 2
  ) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "vacation_blocks_action",
      audit: { ...baseAudit, reason: "vacation_blocks_action" },
    };
  }
  if (proposal.scopeExpiresAt) {
    const exp = Date.parse(proposal.scopeExpiresAt);
    const now = Date.parse(nowIso);
    if (Number.isFinite(exp) && now > exp) {
      return {
        ok: false,
        proposalId: proposal.proposalId,
        correlationId: proposal.correlationId,
        reason: "scope_expired",
        audit: { ...baseAudit, reason: "scope_expired" },
      };
    }
  }
  if (proposal.costBudgetUnits == null && WRITE_ACTIONS.has(proposal.action)) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "budget_required",
      audit: { ...baseAudit, reason: "budget_required" },
    };
  }
  if (
    proposal.action === "knowledge.refresh_authorized" &&
    !proposal.approvedKnowledgeSourceId
  ) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "knowledge_source_required",
      audit: { ...baseAudit, reason: "knowledge_source_required" },
    };
  }

  const trust = gateMasterActionRequest({
    contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
    actionId: proposal.proposalId,
    engineId: proposal.engineId,
    actorId: proposal.actorId,
    tenantId: proposal.tenantId,
    entitlementGranted: proposal.entitlementGranted,
    scope: proposal.scope,
    riskLevel: proposal.riskLevel,
    idempotencyKey: proposal.idempotencyKey,
    correlationId: proposal.correlationId,
    deadlineAt: proposal.scopeExpiresAt,
    retryCap: 3,
    costBudgetUnits: proposal.costBudgetUnits,
    cancellationRequested: false,
    arbitraryExecutionAllowed: false,
  });
  if (!trust.ok) {
    return {
      ok: false,
      proposalId: proposal.proposalId,
      correlationId: proposal.correlationId,
      reason: "trust_gate_failed",
      audit: { ...baseAudit, reason: trust.reason },
    };
  }

  const isRead =
    proposal.action.endsWith("_read") ||
    proposal.action === "website.preview_request" ||
    proposal.action === "connect.sync_checkpoint_read" ||
    proposal.action === "commercial.entitlement_read" ||
    proposal.action === "booking.availability_read";

  return {
    ok: true,
    status: isRead ? "readonly_completed" : "proposed",
    proposalId: proposal.proposalId,
    correlationId: proposal.correlationId,
    executionAllowed: false,
    audit: {
      ...baseAudit,
      outcome: isRead ? "readonly" : "proposed",
    },
  };
}

export const KOMPIS_BRIDGE_DESIGN = {
  proposalSeparatedFromExecution: true,
  executionAllowedInV2: false,
  frozenPublicChainEditable: false,
  privateCrawlAllowed: false,
  reuseBusinessDnaApprovedSources: true,
  outboundSendAllowed: false,
} as const;
