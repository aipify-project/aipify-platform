import {
  audiencesAllowRetrieval,
  isPlatformKompisAudience,
  parsePlatformKompisAudiences,
  type PlatformKompisAudience,
  type PlatformKompisVisibilityPurpose,
} from "./audiences";
import type { PlatformKompisScope } from "./scope";

export type PlatformKompisKnowledgeArticle = {
  id: string;
  workflow_status: string;
  audiences: readonly string[];
  visibility_purposes: readonly string[];
  product_refs: readonly string[];
  panel_refs: readonly string[];
  program_scope: string | null;
  summary?: string;
  title?: string;
};

export type PlatformKompisRetrievalRequest = {
  scope: PlatformKompisScope;
  /** Optional product allow-list from entitlements — empty means no product filter. */
  allowedProductRefs?: readonly string[];
  /** Optional panel/module context — empty means no panel filter. */
  allowedPanelRefs?: readonly string[];
};

export type PlatformKompisRetrievalDenial =
  | "not_published"
  | "empty_audiences"
  | "audience_mismatch"
  | "missing_kompis_retrieval_purpose"
  | "internal_only"
  | "program_scope_mismatch"
  | "product_ref_mismatch"
  | "panel_ref_mismatch";

/**
 * Authoritative pre-model filter. Metadata alone is never enough —
 * every article must pass this before it may enter model input.
 */
export function evaluateKompisKnowledgeEligibility(
  article: PlatformKompisKnowledgeArticle,
  request: PlatformKompisRetrievalRequest,
): { allowed: true } | { allowed: false; reason: PlatformKompisRetrievalDenial } {
  if (article.workflow_status !== "published") {
    return { allowed: false, reason: "not_published" };
  }

  const audiences = parsePlatformKompisAudiences(article.audiences);
  if (audiences.length === 0) {
    return { allowed: false, reason: "empty_audiences" };
  }

  if (!audiencesAllowRetrieval(audiences, request.scope.audiences)) {
    return { allowed: false, reason: "audience_mismatch" };
  }

  const purposes = parseVisibilityPurposes(article.visibility_purposes);
  if (!purposes.includes("kompis_retrieval")) {
    return { allowed: false, reason: "missing_kompis_retrieval_purpose" };
  }

  if (purposes.includes("internal_only")) {
    // internal_only is platform-admin operator knowledge — never APP/partners/public/support.
    if (request.scope.workspace !== "platform" || !request.scope.allowCrossTenantAggregates) {
      return { allowed: false, reason: "internal_only" };
    }
  }

  if (article.program_scope) {
    if (!request.scope.programScopeId || request.scope.programScopeId !== article.program_scope) {
      return { allowed: false, reason: "program_scope_mismatch" };
    }
  }

  const productRefs = asStringArray(article.product_refs);
  if (productRefs.length > 0) {
    const allowed = request.allowedProductRefs ?? [];
    if (allowed.length === 0 || !productRefs.some((ref) => allowed.includes(ref))) {
      return { allowed: false, reason: "product_ref_mismatch" };
    }
  }

  const panelRefs = asStringArray(article.panel_refs);
  if (panelRefs.length > 0) {
    const allowed = request.allowedPanelRefs ?? [];
    if (allowed.length === 0 || !panelRefs.some((ref) => allowed.includes(ref))) {
      return { allowed: false, reason: "panel_ref_mismatch" };
    }
  }

  return { allowed: true };
}

export function filterKompisKnowledgeForModelInput(
  articles: readonly PlatformKompisKnowledgeArticle[],
  request: PlatformKompisRetrievalRequest,
): PlatformKompisKnowledgeArticle[] {
  return articles.filter(
    (article) => evaluateKompisKnowledgeEligibility(article, request).allowed,
  );
}

export function assertPublishAudiences(
  audiences: readonly unknown[],
): { ok: true; audiences: PlatformKompisAudience[] } | { ok: false; error: "empty_audiences" | "invalid_audience" } {
  if (!Array.isArray(audiences) || audiences.length === 0) {
    return { ok: false, error: "empty_audiences" };
  }
  const parsed = parsePlatformKompisAudiences(audiences);
  if (parsed.length !== audiences.length) {
    return { ok: false, error: "invalid_audience" };
  }
  return { ok: true, audiences: parsed };
}

function parseVisibilityPurposes(raw: readonly string[]): PlatformKompisVisibilityPurpose[] {
  const allowed = new Set(["faq_display", "kompis_retrieval", "internal_only"]);
  const out: PlatformKompisVisibilityPurpose[] = [];
  for (const item of raw) {
    if (allowed.has(item)) out.push(item as PlatformKompisVisibilityPurpose);
  }
  return out;
}

function asStringArray(raw: readonly string[] | null | undefined): string[] {
  if (!raw) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function isAudienceToken(value: string): boolean {
  return isPlatformKompisAudience(value);
}
