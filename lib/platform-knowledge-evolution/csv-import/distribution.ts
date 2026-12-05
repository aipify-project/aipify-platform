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

export type IsolationGateStatus = "PASS" | "FAIL" | "MISSING" | "PARTIAL";

/**
 * Authoritative isolation gate statuses for this continuation.
 * Updated only from authorized Core probes + distribution contract tests.
 * Do not invent IDs. Do not flip to PASS without evidence.
 */
export const INTERNAL_IDENTITY_GATES = {
  /** Prod: platform company + org app license state exist; dedicated non-billable license row MISSING. Staging: org-only. */
  INTERNAL_LICENSE_VERIFIED: "PARTIAL" as IsolationGateStatus,
  /** Staging + Production: zero installations for Aipify platform company. */
  INSTALLATION_ISOLATION_VERIFIED: "MISSING" as IsolationGateStatus,
  /** Code contract: draft/fail-closed audiences + no customer Web/Bedrift auto-distribution (unit tests). */
  KNOWLEDGE_DISTRIBUTION_VERIFIED: "PASS" as IsolationGateStatus,
} as const;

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
  return (
    INTERNAL_IDENTITY_GATES.INTERNAL_LICENSE_VERIFIED === "PASS" &&
    INTERNAL_IDENTITY_GATES.INSTALLATION_ISOLATION_VERIFIED === "PASS" &&
    INTERNAL_IDENTITY_GATES.KNOWLEDGE_DISTRIBUTION_VERIFIED === "PASS"
  );
}

export function assertBulkPublicationAllowed():
  | { ok: true }
  | {
      ok: false;
      reason: "isolation_gates_incomplete";
      gates: typeof INTERNAL_IDENTITY_GATES;
    } {
  if (isBulkKnowledgePublicationEnabled()) return { ok: true };
  return {
    ok: false,
    reason: "isolation_gates_incomplete",
    gates: INTERNAL_IDENTITY_GATES,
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
