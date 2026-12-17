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
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/** Expected Core RPCs — Agent 1 owns activation. Fail-closed until present. */
const CORE_RPCS = {
  getBundle: "get_sales_partner_seller_commission_terms_bundle",
  saveDraft: "upsert_sales_partner_seller_commission_terms_draft",
  publish: "publish_sales_partner_seller_commission_terms",
} as const;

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

    const { data, error } = await supabase.rpc(CORE_RPCS.getBundle, {
      p_language: language,
    });

    if (error) {
      const draft = emptySellerCommissionTermsDocument(language);
      return NextResponse.json({
        draft,
        published: null,
        readiness: evaluateSellerCommissionTermsReadiness(null, { coreAvailable: false }),
        writesActivated: SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
        coreAvailable: false,
        notice: "seller_commission_terms_core_pending",
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const draft =
      parseSellerCommissionTermsDocument(payload.draft) ??
      emptySellerCommissionTermsDocument(language);
    const published = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument(payload.published),
    );

    return NextResponse.json({
      draft,
      published,
      readiness: evaluateSellerCommissionTermsReadiness(published, { coreAvailable: true }),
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

    const rpcName = action === "publish" ? CORE_RPCS.publish : CORE_RPCS.saveDraft;
    const { data, error } = await supabase.rpc(rpcName, {
      p_title: normalized.title,
      p_body_html: normalized.bodyHtml,
      p_language: normalized.language,
      p_idempotency_key:
        typeof body.idempotencyKey === "string" && body.idempotencyKey.trim()
          ? body.idempotencyKey.trim()
          : crypto.randomUUID(),
    });

    if (error) {
      return NextResponse.json({
        persisted: false,
        writesActivated: true,
        notice: "seller_commission_terms_core_pending",
        error: error.message,
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const draft =
      parseSellerCommissionTermsDocument(payload.draft) ??
      emptySellerCommissionTermsDocument(normalized.language);
    const published = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument(payload.published),
    );

    return NextResponse.json({
      persisted: Boolean(payload.persisted ?? true),
      writesActivated: true,
      draft,
      published,
      readiness: evaluateSellerCommissionTermsReadiness(published, { coreAvailable: true }),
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
