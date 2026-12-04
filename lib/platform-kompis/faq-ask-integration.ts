/**
 * FAQ evidence integration for Platform Kompis ask.
 * Persistence-gated SQL retrieval + deterministic (mock-safe) answer composition.
 * Never calls paid model APIs.
 */
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "./persistence";
import {
  invokeInternalKompisKnowledgeFilter,
  applyServerKompisKnowledgeFilter,
} from "./retrieval-boundary";
import type { PlatformKompisKnowledgeArticle } from "./retrieval";
import type { PlatformKompisScope } from "./scope";

type ServiceRoleClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
};

export type FaqEvidenceItem = {
  id: string;
  title: string;
  summary: string;
};

export function mapFilterPayloadToArticles(items: unknown[]): PlatformKompisKnowledgeArticle[] {
  return items
    .map((raw) => {
      if (!raw || typeof raw !== "object") return null;
      const row = raw as Record<string, unknown>;
      const id = typeof row.id === "string" ? row.id : null;
      if (!id) return null;
      return {
        id,
        workflow_status: "published",
        audiences: Array.isArray(row.audiences) ? row.audiences.map(String) : [],
        visibility_purposes: Array.isArray(row.visibility_purposes)
          ? row.visibility_purposes.map(String)
          : [],
        product_refs: Array.isArray(row.product_refs) ? row.product_refs.map(String) : [],
        panel_refs: Array.isArray(row.panel_refs) ? row.panel_refs.map(String) : [],
        program_scope: typeof row.program_scope === "string" ? row.program_scope : null,
        title: typeof row.title === "string" ? row.title : undefined,
        summary: typeof row.summary === "string" ? row.summary : undefined,
      } satisfies PlatformKompisKnowledgeArticle;
    })
    .filter((item): item is PlatformKompisKnowledgeArticle => item !== null);
}

export function toFaqEvidence(articles: readonly PlatformKompisKnowledgeArticle[]): FaqEvidenceItem[] {
  return articles.map((article) => ({
    id: article.id,
    title: article.title?.trim() || article.id,
    summary: article.summary?.trim() || "",
  }));
}

/** Deterministic answer from FAQ evidence — no paid model call. */
export function composeFaqMockAnswer(
  evidence: readonly FaqEvidenceItem[],
  fallbackUnknown: string,
): string {
  if (evidence.length === 0) return fallbackUnknown;
  const blocks = evidence.map((item, index) => {
    const body = item.summary || item.title;
    return `${index + 1}. ${item.title}\n${body}`.trim();
  });
  return blocks.join("\n\n");
}

/**
 * Load FAQ articles for model/input composition via service_role internal filter.
 * When persistence is false, returns skipped (Core corpus path remains authoritative).
 */
export async function loadAuthorizedFaqEvidenceForAsk(
  scope: PlatformKompisScope,
  extras?: {
    allowedProductRefs?: readonly string[];
    allowedPanelRefs?: readonly string[];
    /** Test/Staging harness only — never expose to client. */
    forcePersistenceEnabled?: boolean;
    serviceRoleClient?: ServiceRoleClient;
  },
): Promise<
  | { ok: true; evidence: FaqEvidenceItem[]; skipped?: false }
  | { ok: true; evidence: []; skipped: true; reason: string }
> {
  const enabled =
    extras?.forcePersistenceEnabled === true || PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED;
  if (!enabled) {
    return {
      ok: true,
      evidence: [],
      skipped: true,
      reason: "PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED=false",
    };
  }

  const client =
    extras?.serviceRoleClient ??
    ((await import("@/lib/supabase/service-role")).createServiceRoleClient() as ServiceRoleClient);
  // Temporarily bypass module flag inside invoke by inlining RPC when forced.
  if (extras?.forcePersistenceEnabled && !PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED) {
    const audiences = [...scope.audiences];
    if (audiences.length === 0) {
      return { ok: true, evidence: [], skipped: true, reason: "empty_request_audiences" };
    }
    const { data, error } = await client.rpc("_platform_kompis_filter_knowledge_internal", {
      p_request_audiences: audiences,
      p_workspace: scope.workspace,
      p_program_scope: scope.programScopeId,
      p_allowed_product_refs: extras.allowedProductRefs ?? [],
      p_allowed_panel_refs: extras.allowedPanelRefs ?? [],
      p_allow_internal_only: Boolean(
        scope.workspace === "platform" && scope.allowCrossTenantAggregates,
      ),
    });
    if (error) throw new Error(`internal_kompis_filter_failed:${error.code ?? "unknown"}`);
    const payload = (data ?? {}) as { items?: unknown[] };
    const articles = mapFilterPayloadToArticles(
      Array.isArray(payload.items) ? payload.items : [],
    );
    const filtered = applyServerKompisKnowledgeFilter(articles, scope, extras);
    return { ok: true, evidence: toFaqEvidence(filtered) };
  }

  const result = await invokeInternalKompisKnowledgeFilter(
    client as Parameters<typeof invokeInternalKompisKnowledgeFilter>[0],
    scope,
    extras,
  );
  if ("skipped" in result && result.skipped) {
    return { ok: true, evidence: [], skipped: true, reason: result.reason };
  }
  const articles = mapFilterPayloadToArticles(result.items);
  const filtered = applyServerKompisKnowledgeFilter(articles, scope, extras);
  return { ok: true, evidence: toFaqEvidence(filtered) };
}
