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
  normalizeSellerCommissionTermsDraft,
  parseSellerCommissionTermsDocument,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Agent 7 admin UI → Agent 1 Core RPCs (one Core).
 * Maps snake_case Core payloads into the Agent 7 document shape.
 */
function mapWorkspacePayload(
  data: unknown,
  language: string,
): {
  draft: ReturnType<typeof emptySellerCommissionTermsDocument>;
  published: ReturnType<typeof toPublicSellerCommissionTerms>;
  history: unknown[];
} {
  const payload = (data ?? {}) as Record<string, unknown>;
  const draft =
    parseSellerCommissionTermsDocument(payload.draft) ??
    emptySellerCommissionTermsDocument(language);
  const published = toPublicSellerCommissionTerms(
    parseSellerCommissionTermsDocument(payload.published),
  );
  const history = Array.isArray(payload.history) ? payload.history : [];
  return { draft, published, history };
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getWorkspace,
      {
        p_program_key: "tenant_commercial",
        p_locale: language,
      },
    );

    if (error) {
      const draft = emptySellerCommissionTermsDocument(language);
      return NextResponse.json({
        draft,
        published: null,
        history: [],
        readiness: evaluateSellerCommissionTermsReadiness(null, { coreAvailable: false }),
        writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
        coreAvailable: false,
        notice: "seller_commission_terms_core_pending",
      });
    }

    const mapped = mapWorkspacePayload(data, language);

    return NextResponse.json({
      draft: mapped.draft,
      published: mapped.published,
      history: mapped.history,
      readiness: evaluateSellerCommissionTermsReadiness(mapped.published, {
        coreAvailable: true,
      }),
      writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
      coreAvailable: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load seller commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      return NextResponse.json({ persisted: false, error: "invalid_body" }, { status: 400 });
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
        { status: 400 },
      );
    }

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      return NextResponse.json({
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
      });
    }

    const idempotencyKey =
      typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : crypto.randomUUID();

    // Always persist draft first (publish requires a draft in Core).
    const { data: draftData, error: draftError } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.saveDraft,
      {
        p_title: normalized.title,
        p_locale: normalized.language,
        p_body_html: normalized.bodyHtml,
        p_idempotency_key: idempotencyKey,
        p_program_key: "tenant_commercial",
      },
    );

    if (draftError) {
      return NextResponse.json({
        persisted: false,
        writesActivated: true,
        notice: "seller_commission_terms_core_pending",
        error: draftError.message,
      });
    }

    let workspaceData: unknown = draftData;

    if (action === "publish") {
      const { data: publishData, error: publishError } = await supabase.rpc(
        SELLER_COMMISSION_TERMS_CORE_RPCS.publish,
        {
          p_idempotency_key: `${idempotencyKey}:publish`,
          p_confirmation: true,
          p_program_key: "tenant_commercial",
          p_locale: normalized.language,
        },
      );
      if (publishError) {
        return NextResponse.json({
          persisted: false,
          writesActivated: true,
          notice: "seller_commission_terms_core_pending",
          error: publishError.message,
        });
      }
      workspaceData = publishData;
    }

    // Reload locale workspace so UI gets draft + published + history consistently.
    const { data: reload } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getWorkspace,
      {
        p_program_key: "tenant_commercial",
        p_locale: normalized.language,
      },
    );
    const mapped = mapWorkspacePayload(reload ?? workspaceData, normalized.language);
    const writePayload = (workspaceData ?? {}) as Record<string, unknown>;

    return NextResponse.json({
      persisted: Boolean(writePayload.persisted ?? writePayload.ok ?? true),
      writesActivated: true,
      draft: mapped.draft,
      published: mapped.published,
      history: mapped.history,
      readiness: evaluateSellerCommissionTermsReadiness(mapped.published, {
        coreAvailable: true,
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save seller commission terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
