import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  parseSellerCommissionTermsDocument,
  SELLER_COMMISSION_TERMS_CORE_RPCS,
  sellerTermsReacceptanceRequired,
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Seller-authorized terms view — current published + accepted version + history.
 * Feature owner: CUSTOMER APP — Agent 1 Core RPC get_seller_sales_partner_commission_terms.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const url = new URL(request.url);
    const language = (url.searchParams.get("language") ?? "en").trim().toLowerCase() || "en";
    // company query = product company / organization_id (tenant that owns the program)
    const organizationId = url.searchParams.get("company")?.trim() || null;

    if (!organizationId) {
      return NextResponse.json({
        current: null,
        accepted: null,
        history: [],
        reacceptanceRequired: false,
        notice: "organization_required",
      });
    }

    const { data, error } = await supabase.rpc(
      SELLER_COMMISSION_TERMS_CORE_RPCS.getSellerAccess,
      {
        p_organization_id: organizationId,
        p_program_id: null,
        p_locale: language,
      },
    );

    if (error) {
      return NextResponse.json({
        current: null,
        accepted: null,
        history: [],
        reacceptanceRequired: false,
        notice: "seller_commission_terms_seller_view_core_pending",
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    if (payload.ok === false) {
      return NextResponse.json({
        current: null,
        accepted: null,
        history: [],
        reacceptanceRequired: false,
        reason: payload.reason ?? "forbidden",
      });
    }

    const current = toPublicSellerCommissionTerms(
      parseSellerCommissionTermsDocument(payload.current ?? payload.published),
    );
    const accepted = parseSellerCommissionTermsDocument(payload.accepted);
    const history = Array.isArray(payload.history) ? payload.history : [];
    const reacceptanceRequired =
      typeof payload.reacceptance_required === "boolean"
        ? payload.reacceptance_required
        : sellerTermsReacceptanceRequired({
            acceptedVersionNumber: accepted?.version ?? null,
            currentPublishedVersionNumber: current?.version ?? null,
          });

    return NextResponse.json({
      current,
      accepted,
      history,
      reacceptanceRequired,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load seller terms";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
