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
  evaluateRecruitmentTermsGate,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  SELLER_COMMISSION_TERMS_WRITES_ACTIVATED,
  type SellerCommissionTermsVersionSnapshot,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function mapVersion(raw: Record<string, unknown> | null | undefined): SellerCommissionTermsVersionSnapshot | null {
  if (!raw || typeof raw.version_id !== "string") return null;
  return {
    versionId: raw.version_id,
    versionNumber: typeof raw.version_number === "number" ? raw.version_number : 0,
    locale: typeof raw.locale === "string" ? raw.locale : "en",
    title: typeof raw.title === "string" ? raw.title : "",
    bodyHtmlSanitized:
      typeof raw.body_html_sanitized === "string" ? raw.body_html_sanitized : "",
    contentHash: typeof raw.content_hash === "string" ? raw.content_hash : "",
    status: raw.status === "published" ? "published" : "draft",
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : null,
    effectiveAt: typeof raw.effective_at === "string" ? raw.effective_at : null,
  };
}

/**
 * Compatibility shim — same Agent 1 Core workspace as /commission-terms.
 * Prefer /api/app/sales-partner/commission-terms for new callers.
 * Recruitment settings reads readiness.hasPublishedTerms from this route.
 */
export async function GET() {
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

    if (!SELLER_COMMISSION_TERMS_WRITES_ACTIVATED) {
      return NextResponse.json(
        {
          ok: true,
          writesActivated: false,
          draft: null,
          published: null,
          readiness: {
            hasPublishedTerms: false,
            blocksRecruitment: true,
            reason: "terms_missing",
          },
          notice: "seller_commission_terms_writer_not_activated",
        },
        { headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getWorkspace,
      { p_program_key: "tenant_commercial" },
    );
    if (error) {
      return NextResponse.json(
        {
          ok: false,
          draft: null,
          published: null,
          readiness: {
            hasPublishedTerms: false,
            blocksRecruitment: true,
            reason: "core_pending",
          },
          notice: "seller_commission_terms_core_pending",
        },
        { headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const published = mapVersion(
      payload.published && typeof payload.published === "object"
        ? (payload.published as Record<string, unknown>)
        : null,
    );
    const draft = mapVersion(
      payload.draft && typeof payload.draft === "object"
        ? (payload.draft as Record<string, unknown>)
        : null,
    );
    const gate = evaluateRecruitmentTermsGate({ published });

    return NextResponse.json(
      {
        ok: payload.ok === true,
        writesActivated: true,
        draft,
        published,
        readiness: {
          hasPublishedTerms: gate.ok,
          blocksRecruitment: !gate.ok,
          reason: gate.ok ? null : gate.reason,
        },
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

/** Writes go through /commission-terms only — avoid dual write paths. */
export async function PATCH() {
  return NextResponse.json(
    {
      ok: false,
      persisted: false,
      notice: "use_commission_terms_route",
      canonicalPath: "/api/app/sales-partner/commission-terms",
    },
    { status: 409, headers: NO_STORE },
  );
}
