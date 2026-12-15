/**
 * V3 operational activation — typed handoff registry for peer agents.
 * Contracts only; domain handlers remain owned by A1/A3/A4/A5.
 */

import { MASTER_REGISTRY_CONTRACT_VERSION } from "./types";
import { CROSS_DOMAIN_JOB_CONTRACTS } from "./cross-domain-contracts";
import { KOMPIS_ALLOWLISTED_ACTIONS } from "./kompis-capability-bridge";
import { getDurableOrchestrationRouting } from "./durable-orchestration";

export type DomainHandoffSummary = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  toAgent: "A1" | "A3" | "A4" | "A5";
  title: string;
  schemaIds: readonly string[];
  allowlistedActions: readonly string[];
  blockedUntil: readonly string[];
  docsPath: string;
};

export function listOperationalDomainHandoffs(): readonly DomainHandoffSummary[] {
  const schemas = CROSS_DOMAIN_JOB_CONTRACTS;
  return [
    {
      contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
      toAgent: "A4",
      title: "Intelligent Page Studio generation",
      schemaIds: schemas
        .filter((s) => s.schemaId.includes("website"))
        .map((s) => s.schemaId),
      allowlistedActions: KOMPIS_ALLOWLISTED_ACTIONS.filter((a) =>
        a.startsWith("website."),
      ),
      blockedUntil: [
        "Trust Action approval for publish/rollback",
        "Website CMS proof chain for LIVE active",
      ],
      docsPath:
        "docs/architecture/AIPIFY_AGENT_4_PAGE_STUDIO_GENERATION_HANDOFF_V3.text",
    },
    {
      contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
      toAgent: "A5",
      title: "Booking / Rental / Connect actions",
      schemaIds: schemas
        .filter(
          (s) =>
            s.schemaId.includes("booking") || s.schemaId.includes("connect"),
        )
        .map((s) => s.schemaId),
      allowlistedActions: KOMPIS_ALLOWLISTED_ACTIONS.filter(
        (a) =>
          a.startsWith("booking.") ||
          a.startsWith("connect.") ||
          a === "knowledge.refresh_authorized",
      ),
      blockedUntil: [
        "Connect durable SQL owner YES",
        "CONNECT_ROBOTS_ACTIVATED owner YES",
        "External credentials YES where required",
      ],
      docsPath:
        "docs/architecture/AIPIFY_AGENT_5_BOOKING_RENTAL_CONNECT_HANDOFF_V3.text",
    },
    {
      contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
      toAgent: "A1",
      title: "Entitlement-aware commercial intelligence",
      schemaIds: schemas
        .filter((s) => s.schemaId.includes("commercial"))
        .map((s) => s.schemaId),
      allowlistedActions: ["commercial.entitlement_read"],
      blockedUntil: [
        "Verified payment path owner YES",
        "Wix case 3000519850 — no billing bypass",
      ],
      docsPath:
        "lib/core/master-registry/cross-domain-contracts.ts",
    },
    {
      contractVersion: MASTER_REGISTRY_CONTRACT_VERSION,
      toAgent: "A3",
      title: "Control Center metrics + alert intent",
      schemaIds: schemas
        .filter((s) => s.schemaId.includes("ops"))
        .map((s) => s.schemaId),
      allowlistedActions: ["ops.alert_intent_prepare"],
      blockedUntil: [
        "Outbound communication send YES",
        "Truthful actual|estimated|unknown metrics only",
      ],
      docsPath:
        "lib/core/master-registry/cross-domain-contracts.ts",
    },
  ] as const;
}

export function getKnowledgeSyncActivationNotes(): {
  continuousSyncAuthorized: false;
  approvedRetrievalOnly: true;
  frozenPublicChainEditable: false;
  routing: ReturnType<typeof getDurableOrchestrationRouting>;
} {
  return {
    continuousSyncAuthorized: false,
    approvedRetrievalOnly: true,
    frozenPublicChainEditable: false,
    routing: getDurableOrchestrationRouting(),
  };
}
