/**
 * Persist Intelligent Page Studio documents through existing CMS / operator draft contracts.
 * Server-only. Never marks content published. Live publish stays YES-gated via Website CMS.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createKompisOperatorIdempotencyKey } from "@/lib/kompis-operator/ids";
import { adaptWebsitePageDocumentToCmsDrafts } from "./cms-adapter";
import type { IntelligentWebsitePlan } from "./intelligent-generation";
import type { WebsitePageDocument } from "./types";
import { WEBSITE_PAGE_STUDIO_SCHEMA_VERSION } from "./types";

export type PersistIntelligentStudioResult =
  | {
      ok: true;
      drafts: Array<{
        draftId: string;
        pageId: string;
        path: string;
        locale: string;
        version: number | null;
        idempotentReplay: boolean;
      }>;
      navigationDraftId: string | null;
      studioOpenPath: string;
    }
  | { ok: false; errorCode: string; detail: string };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Persist generated Page Studio documents as website_page operator drafts
 * plus one website_navigation draft. Returns IDs for opening Page Studio.
 */
export async function persistIntelligentWebsiteDocuments(input: {
  supabase: SupabaseClient;
  organizationId: string;
  plan: IntelligentWebsitePlan;
  documents: readonly WebsitePageDocument[];
  runId?: string | null;
}): Promise<PersistIntelligentStudioResult> {
  if (!input.organizationId.trim()) {
    return {
      ok: false,
      errorCode: "organization_required",
      detail: "Tenant organization is required.",
    };
  }
  if (input.documents.length === 0) {
    return {
      ok: false,
      errorCode: "documents_required",
      detail: "At least one Page Studio document is required.",
    };
  }

  const drafts: Array<{
    draftId: string;
    pageId: string;
    path: string;
    locale: string;
    version: number | null;
    idempotentReplay: boolean;
  }> = [];

  for (const document of input.documents) {
    if (document.organizationId !== input.organizationId) {
      return {
        ok: false,
        errorCode: "tenant_mismatch",
        detail: "Document organization does not match session tenant.",
      };
    }
    const adapted = adaptWebsitePageDocumentToCmsDrafts(document);
    if (!adapted.ok) {
      return {
        ok: false,
        errorCode: adapted.errorCode,
        detail: adapted.detail,
      };
    }

    const primaryLocale =
      document.locales.find((l) => l.locale === document.defaultLocale) ??
      document.locales[0];
    const title =
      primaryLocale?.seo.title ||
      primaryLocale?.headline ||
      document.path;
    const text = [
      primaryLocale?.headline,
      primaryLocale?.intro,
      primaryLocale?.bodyText,
    ]
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 4000);

    const body = {
      text,
      path: document.path,
      metaDescription: primaryLocale?.seo.metaDescription ?? null,
      canonicalUrl: primaryLocale?.seo.canonicalPath ?? document.path,
      altText: document.media.map((m) => m.altText).join(" ").slice(0, 240) || null,
      navigation: null,
      source: "intelligent_page_studio_v3",
      aiGenerated: true,
      published: false,
      pageStudioSchemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      pageStudioDocument: document,
      pageStudioPlanSummary: {
        businessName: input.plan.businessName,
        templateId: input.plan.templateId,
        pageKind: document.kind,
      },
      cmsDraftPreview: adapted.drafts,
      aipifyFooterRequired: true,
    };

    const idempotencyKey = createKompisOperatorIdempotencyKey();
    const { data, error } = await input.supabase.rpc("create_app_kompis_operator_draft", {
      p_draft_kind: "website_page",
      p_title: title.slice(0, 200),
      p_locale: document.defaultLocale,
      p_body: body,
      p_idempotency_key: idempotencyKey,
      p_run_id: input.runId ?? null,
    });
    if (error) {
      return {
        ok: false,
        errorCode: "draft_create_failed",
        detail: "Website draft could not be persisted.",
      };
    }
    const row = asRecord(data);
    const draftId = typeof row.id === "string" ? row.id : "";
    if (!draftId) {
      return {
        ok: false,
        errorCode: "draft_create_failed",
        detail: "Draft id missing after persist.",
      };
    }
    drafts.push({
      draftId,
      pageId: document.pageId,
      path: document.path,
      locale: document.defaultLocale,
      version: typeof row.version === "number" ? row.version : null,
      idempotentReplay: row.idempotent_replay === true,
    });
  }

  let navigationDraftId: string | null = null;
  const navKey = createKompisOperatorIdempotencyKey();
  const { data: navData, error: navError } = await input.supabase.rpc(
    "create_app_kompis_operator_draft",
    {
      p_draft_kind: "website_navigation",
      p_title: `${input.plan.businessName} navigation`,
      p_locale: input.plan.defaultLocale,
      p_body: {
        text: "",
        path: null,
        metaDescription: null,
        canonicalUrl: null,
        altText: null,
        navigation: input.plan.navigation,
        source: "intelligent_page_studio_v3",
        aiGenerated: true,
        published: false,
        pageStudioSchemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      },
      p_idempotency_key: navKey,
      p_run_id: input.runId ?? null,
    },
  );
  if (!navError) {
    const navRow = asRecord(navData);
    navigationDraftId = typeof navRow.id === "string" ? navRow.id : null;
  }

  const primary = drafts[0];
  return {
    ok: true,
    drafts,
    navigationDraftId,
    studioOpenPath: primary
      ? `/app/website/page-studio?draftId=${encodeURIComponent(primary.draftId)}&pageId=${encodeURIComponent(primary.pageId)}`
      : "/app/website/page-studio",
  };
}

export async function loadIntelligentStudioDraft(input: {
  supabase: SupabaseClient;
  draftId: string;
  organizationId: string;
}): Promise<
  | { ok: true; document: WebsitePageDocument; draft: Record<string, unknown> }
  | { ok: false; errorCode: string }
> {
  const { data, error } = await input.supabase.rpc("get_app_kompis_operator_draft", {
    p_draft_id: input.draftId,
  });
  if (error || !data) {
    return { ok: false, errorCode: "draft_not_found" };
  }
  const draft = asRecord(data);
  const body = asRecord(draft.body);
  const document = body.pageStudioDocument;
  if (!document || typeof document !== "object") {
    return { ok: false, errorCode: "not_page_studio_draft" };
  }
  const org =
    typeof (document as WebsitePageDocument).organizationId === "string"
      ? (document as WebsitePageDocument).organizationId
      : "";
  if (org !== input.organizationId) {
    return { ok: false, errorCode: "tenant_mismatch" };
  }
  return {
    ok: true,
    document: document as WebsitePageDocument,
    draft,
  };
}

export async function updateIntelligentStudioDraft(input: {
  supabase: SupabaseClient;
  draftId: string;
  expectedVersion: number;
  document: WebsitePageDocument;
  organizationId: string;
}): Promise<
  | { ok: true; draftId: string; version: number | null }
  | { ok: false; errorCode: string }
> {
  if (input.document.organizationId !== input.organizationId) {
    return { ok: false, errorCode: "tenant_mismatch" };
  }
  const adapted = adaptWebsitePageDocumentToCmsDrafts(input.document);
  if (!adapted.ok) {
    return { ok: false, errorCode: adapted.errorCode };
  }
  const primaryLocale =
    input.document.locales.find((l) => l.locale === input.document.defaultLocale) ??
    input.document.locales[0];
  const title =
    primaryLocale?.seo.title || primaryLocale?.headline || input.document.path;
  const text = [
    primaryLocale?.headline,
    primaryLocale?.intro,
    primaryLocale?.bodyText,
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 4000);

  const { data, error } = await input.supabase.rpc("update_app_kompis_operator_draft", {
    p_draft_id: input.draftId,
    p_title: title.slice(0, 200),
    p_body: {
      text,
      path: input.document.path,
      metaDescription: primaryLocale?.seo.metaDescription ?? null,
      canonicalUrl: primaryLocale?.seo.canonicalPath ?? input.document.path,
      altText: input.document.media.map((m) => m.altText).join(" ").slice(0, 240) || null,
      navigation: null,
      source: "intelligent_page_studio_v3",
      aiGenerated: true,
      published: false,
      pageStudioSchemaVersion: WEBSITE_PAGE_STUDIO_SCHEMA_VERSION,
      pageStudioDocument: input.document,
      cmsDraftPreview: adapted.drafts,
      aipifyFooterRequired: true,
    },
    p_expected_version: input.expectedVersion,
  });
  if (error) {
    const code = /VERSION_CONFLICT/i.test(error.message)
      ? "draft_version_conflict"
      : "draft_update_failed";
    return { ok: false, errorCode: code };
  }
  const row = asRecord(data);
  return {
    ok: true,
    draftId: input.draftId,
    version: typeof row.version === "number" ? row.version : null,
  };
}
