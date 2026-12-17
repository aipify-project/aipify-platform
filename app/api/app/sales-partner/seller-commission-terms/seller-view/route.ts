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
  toPublicSellerCommissionTerms,
} from "@/lib/sales-partner-commercial-product/seller-commission-terms";

/**
 * Seller-authorized terms view — current published + accepted version.
 * Scoped by product company ownership when provided.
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
    const companyId = url.searchParams.get("company")?.trim() || null;
    const productKey = url.searchParams.get("product")?.trim() || null;

    const { data, error } = await supabase.rpc(
      "get_sales_partner_seller_commission_terms_for_seller",
      {
        p_language: language,
        p_company_id: companyId,
        p_product_key: productKey,
      },
    );

    if (error) {
      return NextResponse.json({
        current: null,
        accepted: null,
        notice: "seller_commission_terms_seller_view_core_pending",
      });
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    return NextResponse.json({
      current: toPublicSellerCommissionTerms(
        parseSellerCommissionTermsDocument(payload.current ?? payload.published),
      ),
      accepted: parseSellerCommissionTermsDocument(payload.accepted),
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
