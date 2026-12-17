/**
 * Platform Knowledge CSV / FAQ ownership + distribution gates.
 * Server-side fail-closed: imported knowledge belongs to Aipify internal scope.
 * Never auto-distribute to customer Website Kompis or Kompis Bedrift installs.
 * Bulk publication stays disabled until isolation gates are PASS.
 */

import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { PlatformKompisKnowledgeArticle } from "@/lib/platform-kompis/retrieval";
import {
  evaluateKompisKnowledgeEligibility,
  type PlatformKompisRetrievalRequest,
} from "@/lib/platform-kompis/retrieval";
import { buildPlatformKompisScope } from "@/lib/platform-kompis/scope";
import {
  isAipifyStagingCoreTarget,
  isKcBulkAuthenticatedActorE2ePassEnv,
} from "./staging-core-target";

export type IsolationGateStatus = "PASS" | "FAIL" | "MISSING" | "PARTIAL";

/**
 * Staging-only isolation evidence (2026-12-05 V1.1 apply + actor suite).
 * Never treat as Production verification. Does not alone enable Production bulk.
 */
export const STAGING_INTERNAL_IDENTITY_GATES = {
  INTERNAL_LICENSE_VERIFIED: "PASS" as IsolationGateStatus,
  INSTALLATION_ISOLATION_VERIFIED: "PASS" as IsolationGateStatus,
  KNOWLEDGE_DISTRIBUTION_VERIFIED: "PASS" as IsolationGateStatus,
  /**
   * YES_KC_BULK_AUTHENTICATED_ACTOR_E2E_PASS_V1 — Staging only (2026-12-18).
   * Production remains MISSING until a separate Production YES.
   */
  AUTHENTICATED_ACTOR_E2E: "PASS" as IsolationGateStatus,
} as const;

/**
 * Resolve AUTHENTICATED_ACTOR_E2E for the active Core target.
 * Staging YES must never flip Production bulk enablement.
 */
export function resolveAuthenticatedActorE2eGate(): IsolationGateStatus {
  if (isKcBulkAuthenticatedActorE2ePassEnv()) return "PASS";
  if (isAipifyStagingCoreTarget()) return "PASS";
  return "MISSING";
}

/**
 * Authoritative gates for bulk publication enablement.
 * Production Core identity (AIP-000002 / internal install) verified 2026-12-05.
 * Staging PASS must never alone enable Production bulk — see
 * resolveAuthenticatedActorE2eGate() / isBulkKnowledgePublicationEnabled().
 */
export const INTERNAL_IDENTITY_GATES = {
  /** Production non-billable internal license on AIP-000002 (qbcqoix). */
  INTERNAL_LICENSE_VERIFIED: "PASS" as IsolationGateStatus,
  /** Production platform-company internal install (environment_type=internal). */
  INSTALLATION_ISOLATION_VERIFIED: "PASS" as IsolationGateStatus,
  /** Core RO + contract: no internal FAQ bind; no published KE customer-product leak. */
  KNOWLEDGE_DISTRIBUTION_VERIFIED: "PASS" as IsolationGateStatus,
  /**
   * Default snapshot for Production (MISSING). Live enablement uses
   * resolveAuthenticatedActorE2eGate() so Staging YES does not flip Production.
   */
  AUTHENTICATED_ACTOR_E2E: "MISSING" as IsolationGateStatus,
} as const;

export function getInternalIdentityGates(): typeof INTERNAL_IDENTITY_GATES & {
  AUTHENTICATED_ACTOR_E2E: IsolationGateStatus;
} {
  return {
    ...INTERNAL_IDENTITY_GATES,
    AUTHENTICATED_ACTOR_E2E: resolveAuthenticatedActorE2eGate(),
  };
}

export const PLATFORM_KNOWLEDGE_OWNERSHIP_SCOPE = "aipify_internal" as const;

/** Distribution channels that require explicit approval — never default CSV targets. */
export const FORBIDDEN_DEFAULT_DISTRIBUTION_CHANNELS = [
  "customer_website_kompis",
  "customer_kompis_bedrift",
  "customer_install_auto",
  "public_all",
  "all_audiences",
] as const;

export type ForbiddenDefaultDistributionChannel =
  (typeof FORBIDDEN_DEFAULT_DISTRIBUTION_CHANNELS)[number];

export type KnowledgeImportOwnership = {
  ownershipScope: typeof PLATFORM_KNOWLEDGE_OWNERSHIP_SCOPE;
  /** Always empty on CSV import — distribution is opt-in after explicit publish approval. */
  distributionChannels: readonly string[];
  workflowStatus: "draft";
  autoPublish: false;
  allowCustomerInstallLeak: false;
};

export function isBulkKnowledgePublicationEnabled(): boolean {
  const gates = getInternalIdentityGates();
  return (
    gates.INTERNAL_LICENSE_VERIFIED === "PASS" &&
    gates.INSTALLATION_ISOLATION_VERIFIED === "PASS" &&
    gates.KNOWLEDGE_DISTRIBUTION_VERIFIED === "PASS" &&
    gates.AUTHENTICATED_ACTOR_E2E === "PASS"
  );
}

export function assertBulkPublicationAllowed():
  | { ok: true }
  | {
      ok: false;
      reason: "isolation_gates_incomplete";
      gates: ReturnType<typeof getInternalIdentityGates>;
    } {
  if (isBulkKnowledgePublicationEnabled()) return { ok: true };
  return {
    ok: false,
    reason: "isolation_gates_incomplete",
    gates: getInternalIdentityGates(),
  };
}

/** Reject client attempts to override tenant / install / “publish all”. */
export function rejectClientOwnershipOverrides(raw: Record<string, unknown>): {
  ok: true;
} | { ok: false; code: string } {
  const forbiddenKeys = [
    "tenant_id",
    "company_id",
    "organization_id",
    "installation_id",
    "install_id",
    "customer_id",
    "ownership_scope",
    "auto_publish",
    "publish",
    "distribution_channels",
    // Prevent client injection of retrieval/learning side-channels
    "embedding_id",
    "embeddings",
    "index_id",
    "search_index",
    "cache_key",
    "cache_keys",
    "learning_memory_id",
    "learning_payload",
  ] as const;
  for (const key of forbiddenKeys) {
    if (key in raw && raw[key] !== undefined && raw[key] !== null && raw[key] !== "") {
      return { ok: false, code: `client_override_forbidden:${key}` };
    }
  }
  if (raw.audience_keys === "all" || raw.audiences === "all") {
    return { ok: false, code: "client_override_forbidden:all_audiences" };
  }
  return { ok: true };
}

export function buildCsvImportOwnership(): KnowledgeImportOwnership {
  return {
    ownershipScope: PLATFORM_KNOWLEDGE_OWNERSHIP_SCOPE,
    distributionChannels: [],
    workflowStatus: "draft",
    autoPublish: false,
    allowCustomerInstallLeak: false,
  };
}

export function assertExplicitAudiencesForPublish(
  audiences: readonly PlatformKompisAudience[],
): { ok: true } | { ok: false; code: "empty_audiences" | "bulk_publication_blocked" } {
  const bulk = assertBulkPublicationAllowed();
  if (!bulk.ok) return { ok: false, code: "bulk_publication_blocked" };
  if (!audiences.length) return { ok: false, code: "empty_audiences" };
  return { ok: true };
}

/**
 * Customer Website Kompis / Bedrift runtimes must not receive Platform CSV drafts
 * or unclassified internal knowledge via this path.
 */
export function evaluateCustomerInstallKnowledgeLeak(
  article: PlatformKompisKnowledgeArticle,
  channel: "customer_website_kompis" | "customer_kompis_bedrift",
): { allowed: false; reason: string } {
  if (article.workflow_status !== "published") {
    return { allowed: false, reason: "not_published" };
  }
  // Platform internal ownership never auto-enters customer install retrieval.
  void channel;
  return { allowed: false, reason: "aipify_internal_not_auto_distributed" };
}

export function assertDraftCannotEnterRetrieval(
  article: Pick<PlatformKompisKnowledgeArticle, "workflow_status" | "audiences" | "visibility_purposes" | "product_refs" | "panel_refs" | "program_scope" | "id">,
): boolean {
  const scope = buildPlatformKompisScope({
    workspace: "app",
    locale: "en",
    organizationId: "customer-org-probe",
  });
  const request: PlatformKompisRetrievalRequest = {
    scope,
    allowedProductRefs: ["website_kompis", "kompis_bedrift"],
    allowedPanelRefs: ["install", "support"],
  };
  return !evaluateKompisKnowledgeEligibility(article, request).allowed;
}

export function isForbiddenDefaultDistributionChannel(
  value: string,
): value is ForbiddenDefaultDistributionChannel {
  return (FORBIDDEN_DEFAULT_DISTRIBUTION_CHANNELS as readonly string[]).includes(value);
}
