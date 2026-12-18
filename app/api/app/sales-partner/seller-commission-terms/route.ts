import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  emptySellerCommissionTermsDocument,
  evaluateSellerCommissionTermsReadiness,
  mapCoreVersionToUiDocument,
  normalizeSellerCommissionTermsDraft,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import { listDraftLocales } from "@/lib/global-language-center/draft-store";
import { listCustomerActiveGlobalLocales } from "@/lib/global-language-center/locale-registry";
import { TRANSLATION_ADAPTER_POLICY } from "@/lib/global-language-center/translation-adapter";
import { mergeBusinessLanguageOptions } from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function contentLocalesPayload() {
  const metadataLocales = listDraftLocales();
  const glcRows = listCustomerActiveGlobalLocales({ metadataLocales });
  const merged = mergeBusinessLanguageOptions({
    glcSuggested: glcRows.map((row) => ({
      id: row.id,
      bcp47: row.bcp47,
      displayName: row.displayName,
      nativeName: row.nativeName,
      direction: row.direction === "rtl" ? "rtl" : "ltr",
    })),
    includeExtendedCatalog: true,
  });
  return {
    contentLocales: merged.map((row) => ({
      id: row.id,
      label: row.nativeName || row.displayName || row.id,
      bcp47: row.bcp47,
      flagSrc: glcRows.find((g) => g.id === row.id)?.flagSrc ?? null,
      flagEmoji: glcRows.find((g) => g.id === row.id)?.flagEmoji ?? null,
      source: row.source,
      direction: row.direction,
      providerSupport: row.providerSupport,
    })),
    contentLocalesSource:
      metadataLocales.length > 0
        ? ("glc_metadata_plus_business_catalog" as const)
        : ("bootstrap_plus_business_catalog" as const),
    translation: {
      paidCallsAllowed: TRANSLATION_ADAPTER_POLICY.paidCallsAllowed,
      requiresOwnerYesForProvider: TRANSLATION_ADAPTER_POLICY.requiresOwnerYesForProvider,
      neverAutoPublish: TRANSLATION_ADAPTER_POLICY.neverAutoPublish,
    },
  };
}

function withCompanyDisplayName<T extends { companyDisplayName: string | null }>(
  document: T,
  companyDisplayName: string | null,
): T {
  if (document.companyDisplayName?.trim() || !companyDisplayName) return document;
  return { ...document, companyDisplayName };
}

function mapWorkspace(payload: Record<string, unknown>, language: string) {
  const draft =
    mapCoreVersionToUiDocument(payload.draft, {
      documentId:
        typeof payload.document_id === "string" ? payload.document_id : null,
      organizationId:
        typeof payload.organization_id === "string" ? payload.organization_id : null,
      sellerProgramId:
        typeof payload.program_id === "string" ? payload.program_id : null,
      language,
      status: "draft",
    }) ?? emptySellerCommissionTermsDocument(language);

  const published = toPublicSellerCommissionTerms(
    mapCoreVersionToUiDocument(payload.published, {
      documentId:
        typeof payload.document_id === "string" ? payload.document_id : null,
      organizationId:
        typeof payload.organization_id === "string" ? payload.organization_id : null,
      sellerProgramId:
        typeof payload.program_id === "string" ? payload.program_id : null,
      status: "published",
    }),
  );

  return { draft, published };
}

/**
 * Company seller & commission terms — Agent 7 admin UI → Agent 1 Core RPCs.
 * Feature owner: CUSTOMER APP. One Core; no parallel terms engine.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const url = new URL(request.url);
    const language = (url.searchParams.get("language") ?? "en").trim().toLowerCase() || "en";

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      const draft = emptySellerCommissionTermsDocument(language);
      return NextResponse.json(
        {
          draft,
          published: null,
          readiness: evaluateSellerCommissionTermsReadiness(null, {
            coreAvailable: false,
          }),
          writesActivated: false,
          coreAvailable: false,
          notice: "seller_commission_terms_writer_not_activated",
          ...contentLocalesPayload(),
        },
        { headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getWorkspace,
      {
        p_program_key: "tenant_commercial",
        p_locale: language,
      },
    );

    if (error) {
      const draft = emptySellerCommissionTermsDocument(language);
      return NextResponse.json(
        {
          draft,
          published: null,
          readiness: evaluateSellerCommissionTermsReadiness(null, {
            coreAvailable: false,
          }),
          writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
          coreAvailable: false,
          notice: "seller_commission_terms_core_pending",
          ...contentLocalesPayload(),
        },
        { headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const mapped = mapWorkspace(payload, language);
    const companyDisplayName =
      access.context.workspace_name?.trim() ||
      access.context.licensed_to?.trim() ||
      null;
    const draft = withCompanyDisplayName(mapped.draft, companyDisplayName);
    const published = mapped.published
      ? withCompanyDisplayName(mapped.published, companyDisplayName)
      : null;

    return NextResponse.json(
      {
        draft,
        published,
        readiness: evaluateSellerCommissionTermsReadiness(published, {
          coreAvailable: true,
        }),
        writesActivated: true,
        coreAvailable: true,
        history: Array.isArray(payload.history) ? payload.history : [],
        ...contentLocalesPayload(),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load seller commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json(
        { persisted: false, error: "invalid_body" },
        { status: 400, headers: NO_STORE },
      );
    }

    const action = body.action === "publish" ? "publish" : "save_draft";
    const normalized = normalizeSellerCommissionTermsDraft({
      title: body.title,
      bodyHtml: body.bodyHtml,
      language: body.language,
    });
    if (!normalized.ok) {
      return NextResponse.json(
        { persisted: false, issues: normalized.issues, error: "validation_failed" },
        { status: 400, headers: NO_STORE },
      );
    }

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      return NextResponse.json(
        {
          persisted: false,
          writesActivated: false,
          notice: "seller_commission_terms_writer_not_activated",
          draft: {
            ...emptySellerCommissionTermsDocument(normalized.language),
            title: normalized.title,
            bodyHtml: normalized.bodyHtml,
            language: normalized.language,
            status: "draft" as const,
          },
        },
        { headers: NO_STORE },
      );
    }

    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : crypto.randomUUID();

    if (action === "publish") {
      const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.publish, {
        p_idempotency_key: idempotencyKey,
        p_confirmation: body.confirmation === true || body.confirm === true,
        p_program_key: "tenant_commercial",
        p_locale: normalized.language,
      });
      if (error) {
        return NextResponse.json(
          {
            persisted: false,
            writesActivated: true,
            notice: "seller_commission_terms_core_pending",
            error: error.message,
          },
          { headers: NO_STORE },
        );
      }
      const payload = (data ?? {}) as Record<string, unknown>;
      const { draft, published } = mapWorkspace(payload, normalized.language);
      return NextResponse.json(
        {
          persisted: Boolean(payload.persisted ?? payload.ok ?? true),
          writesActivated: true,
          draft,
          published,
          readiness: evaluateSellerCommissionTermsReadiness(published, {
            coreAvailable: true,
          }),
        },
        { headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(SELLER_COMMISSION_TERMS_CORE_RPCS.saveDraft, {
      p_title: normalized.title,
      p_locale: normalized.language,
      p_body_html: body.bodyHtml, // raw — Core re-sanitizes authoritatively
      p_idempotency_key: idempotencyKey,
      p_program_key: "tenant_commercial",
      p_target_version_number:
        typeof body.targetVersionNumber === "number" ? body.targetVersionNumber : null,
    });

    if (error) {
      return NextResponse.json(
        {
          persisted: false,
          writesActivated: true,
          notice: "seller_commission_terms_core_pending",
          error: error.message,
        },
        { headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const draft =
      mapCoreVersionToUiDocument(payload.draft ?? payload.version ?? payload, {
        language: normalized.language,
        status: "draft",
      }) ?? {
        ...emptySellerCommissionTermsDocument(normalized.language),
        title: normalized.title,
        bodyHtml: normalized.bodyHtml,
      };
    const published = toPublicSellerCommissionTerms(
      mapCoreVersionToUiDocument(payload.published, { status: "published" }),
    );

    return NextResponse.json(
      {
        persisted: Boolean(payload.persisted ?? payload.ok ?? true),
        writesActivated: true,
        draft,
        published,
        readiness: evaluateSellerCommissionTermsReadiness(published, {
          coreAvailable: true,
        }),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save seller commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
