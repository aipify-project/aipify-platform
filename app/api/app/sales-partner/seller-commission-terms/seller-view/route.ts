import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  normalizeTermsLocale,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  type SellerCommissionTermsPublicView,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import { sanitizeSellerCommissionTermsHtml } from "@/lib/sales-partner-commercial-product/seller-commission-terms-sanitize";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function mapPublic(raw: Record<string, unknown> | null | undefined): SellerCommissionTermsPublicView | null {
  if (!raw || typeof raw.version_id !== "string") return null;
  return {
    organizationId: typeof raw.organization_id === "string" ? raw.organization_id : "",
    programId: typeof raw.program_id === "string" ? raw.program_id : "",
    companyDisplayName:
      typeof raw.company_display_name === "string" ? raw.company_display_name : "",
    companyLogoPath:
      typeof raw.company_logo_path === "string" ? raw.company_logo_path : null,
    versionId: raw.version_id,
    versionNumber: typeof raw.version_number === "number" ? raw.version_number : 0,
    locale: typeof raw.locale === "string" ? raw.locale : "en",
    title: typeof raw.title === "string" ? raw.title : "",
    bodyHtmlSanitized: sanitizeSellerCommissionTermsHtml(
      typeof raw.body_html_sanitized === "string" ? raw.body_html_sanitized : "",
    ),
    contentHash: typeof raw.content_hash === "string" ? raw.content_hash : "",
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : "",
    effectiveAt: typeof raw.effective_at === "string" ? raw.effective_at : "",
  };
}

/**
 * Seller-authorized terms view — current published + accepted version + history.
 * Scoped by product company ownership when provided.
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

    const url = new URL(request.url);
    const language =
      normalizeTermsLocale(url.searchParams.get("language") ?? "en") ?? "en";
    const companyId = url.searchParams.get("company")?.trim() || null;
    const productKey = url.searchParams.get("product")?.trim() || null;

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getSellerAccess,
      {
        p_locale: language,
        p_company_id: companyId,
        p_product_key: productKey,
      },
    );

    if (error) {
      return NextResponse.json(
        {
          current: null,
          accepted: null,
          history: [],
          notice: "seller_commission_terms_seller_view_core_pending",
        },
        { headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    return NextResponse.json(
      {
        current: mapPublic(
          payload.current && typeof payload.current === "object"
            ? (payload.current as Record<string, unknown>)
            : payload.published && typeof payload.published === "object"
              ? (payload.published as Record<string, unknown>)
              : null,
        ),
        accepted: mapPublic(
          payload.accepted && typeof payload.accepted === "object"
            ? (payload.accepted as Record<string, unknown>)
            : null,
        ),
        history: Array.isArray(payload.history) ? payload.history : [],
        requiresReacceptance: payload.requires_reacceptance === true,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load seller terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
