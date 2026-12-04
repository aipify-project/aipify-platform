/**
 * Server retrieval boundary for Platform Kompis / KEC audience-scoped knowledge.
 *
 * Authorized SQL role after V3 final apply:
 *   - service_role (GRANT EXECUTE on _platform_kompis_filter_knowledge_internal)
 *   - function owner (postgres)
 * Forbidden: PUBLIC / anon / authenticated (REVOKE ALL)
 *
 * Live ask path (persistence=false):
 *   resolvePlatformKompisAskAccess → askPlatformKompis → searchPlatformKnowledge
 *   Core corpus does not read KEC audience columns → no audience-filter bypass.
 *
 * When PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED flips (separate YES):
 *   Call filterKompisKnowledgeForModelInput with server-derived scope, and/or
 *   invokeInternalKompisKnowledgeFilter via service-role client only.
 *   Never accept audiences/workspace/program/product/panel/internal flags from body.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "./persistence";
import {
  filterKompisKnowledgeForModelInput,
  type PlatformKompisKnowledgeArticle,
  type PlatformKompisRetrievalRequest,
} from "./retrieval";
import type { PlatformKompisScope } from "./scope";

export const PLATFORM_KOMPIS_INTERNAL_FILTER_RPC =
  "_platform_kompis_filter_knowledge_internal" as const;

export const PLATFORM_KOMPIS_RETRIEVAL_BOUNDARY = {
  authorizedSqlRoles: ["service_role", "postgres"] as const,
  revokedSqlRoles: ["public", "anon", "authenticated"] as const,
  clientCallableFilterForbidden: true,
  scopeSource: "resolvePlatformKompisAskAccess" as const,
  liveAskCorpus: "searchPlatformKnowledge" as const,
  kecPersistenceGate: "PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED" as const,
} as const;

/**
 * Apply the authoritative TS eligibility filter before any KEC article may
 * enter model input. Safe to call even while persistence is false.
 */
export function applyServerKompisKnowledgeFilter(
  articles: readonly PlatformKompisKnowledgeArticle[],
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
  },
): PlatformKompisKnowledgeArticle[] {
  const request: PlatformKompisRetrievalRequest = {
    scope,
    allowedProductRefs: extras?.allowedProductRefs,
    allowedPanelRefs: extras?.allowedPanelRefs,
  };
  return filterKompisKnowledgeForModelInput(articles, request);
}

/**
 * Optional SQL mirror of the filter. Requires service_role client and applied
 * V3 final migration. Gated by persistence flag — returns empty when disabled.
 */
export async function invokeInternalKompisKnowledgeFilter(
  serviceRoleClient: SupabaseClient,
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
  },
): Promise<{ items: unknown[]; deniedEmptyRequestAudiences?: boolean } | { skipped: true; reason: string }> {
  if (!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) {
    return {
      skipped: true,
      reason: "PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED=false",
    };
  }

  const audiences = [...scope.audiences];
  if (audiences.length === 0) {
    return { items: [], deniedEmptyRequestAudiences: true };
  }

  const { data, error } = await serviceRoleClient.rpc(PLATFORM_KOMPIS_INTERNAL_FILTER_RPC, {
    p_request_audiences: audiences,
    p_workspace: scope.workspace,
    p_program_scope: scope.programScopeId,
    p_allowed_product_refs: extras?.allowedProductRefs ?? [],
    p_allowed_panel_refs: extras?.allowedPanelRefs ?? [],
    p_allow_internal_only: Boolean(
      scope.workspace === "platform" && scope.allowCrossTenantAggregates,
    ),
  });

  if (error) {
    throw new Error(`internal_kompis_filter_failed:${error.code ?? "unknown"}`);
  }

  const payload = (data ?? {}) as {
    items?: unknown[];
    denied_empty_request_audiences?: boolean;
  };

  return {
    items: Array.isArray(payload.items) ? payload.items : [],
    deniedEmptyRequestAudiences: Boolean(payload.denied_empty_request_audiences),
  };
}
