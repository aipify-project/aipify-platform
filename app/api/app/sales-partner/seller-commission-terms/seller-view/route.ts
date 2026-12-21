import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";
import {
  parseSellerCommissionTermsDocument,
  resolveSellerCommissionTermsLocale,
  sellerRequiresTermsReacceptance,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Seller-authorized terms view — current published + accepted version + history.
 * Uses Agent 1 Core RPC. Reacceptance is version_number only (not language).
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(request.url);
    const language = resolveSellerCommissionTermsLocale(
      url.searchParams.get("language"),
      await getLocale(),
    );
    if (!language) {
      return NextResponse.json(
        {
          current: null,
          accepted: null,
          reacceptanceRequired: false,
          history: [],
          notice: "missing_locale_copy",
        },
        { status: 400 },
      );
    }
    const companyId = url.searchParams.get("company")?.trim() || null;

    if (!companyId) {
      return NextResponse.json({
        current: null,
        accepted: null,
        reacceptanceRequired: false,
        history: [],
        notice: "company_required",
      });
    }

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getSellerAccess,
      {
        p_organization_id: companyId,
        p_program_id: null,
        p_locale: language,
      },
    );

    if (error) {
      return NextResponse.json({
        current: null,
        accepted: null,
        reacceptanceRequired: false,
        history: [],
        notice: "seller_commission_terms_seller_view_core_pending",
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const current = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument({
        ...(typeof payload.current === "object" && payload.current
          ? (payload.current as object)
          : {}),
        status: "published",
      }),
    );
    const accepted = parseSellerCommissionTermsDocument(payload.accepted);
    const reacceptanceRequired =
      typeof payload.reacceptance_required === "boolean"
        ? payload.reacceptance_required
        : sellerRequiresTermsReacceptance({
            acceptedVersionNumber: accepted?.version ?? null,
            currentPublishedVersionNumber: current?.version ?? null,
          });

    return NextResponse.json({
      current,
      accepted,
      reacceptanceRequired,
      organizationId:
        typeof payload.organization_id === "string" ? payload.organization_id : companyId,
      programId: typeof payload.program_id === "string" ? payload.program_id : null,
      history: Array.isArray(payload.history) ? payload.history : [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load seller terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_commission_terms_failed", access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
