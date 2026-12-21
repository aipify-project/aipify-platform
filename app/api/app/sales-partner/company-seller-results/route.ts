import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { MERCHANT_LEDGER_CORE_READY } from "@/lib/sales-partner-commercial-product/merchant-ledger-status";
import {
  COMPANY_SELLER_RESULTS_RPC,
  companySellerResultsUnavailable,
  mapCompanySellerResultsFromRpc,
} from "@/lib/sales-partner-commercial-product/company-seller-results-contract";

/**
 * Company-level seller results — thin Core client for Agent 2.
 * Does not invent KPIs. Does not change APP dashboard UI.
 * Fail-closed when Core RPC missing or ledger gate off.
 * Feature owner: CUSTOMER APP (thin) + Core RPC (Agent 4).
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    if (!MERCHANT_LEDGER_CORE_READY) {
      const body = companySellerResultsUnavailable("ledger_unavailable");
      return NextResponse.json({ ok: false, results: body, coreReady: false });
    }

    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") || "100");
    const offset = Number(url.searchParams.get("offset") || "0");
    const periodStart = url.searchParams.get("periodStart");
    const periodEnd = url.searchParams.get("periodEnd");

    const { data, error } = await supabase.rpc(COMPANY_SELLER_RESULTS_RPC, {
      p_program_key: "tenant_commercial",
      p_period_start: periodStart || null,
      p_period_end: periodEnd || null,
      p_limit: Number.isFinite(limit) ? limit : 100,
      p_offset: Number.isFinite(offset) ? offset : 0,
    });

    if (error) {
      const msg = error.message || "";
      const missing =
        /does not exist|Could not find the function|schema cache/i.test(msg);
      const body = companySellerResultsUnavailable(
        missing ? "ledger_unavailable" : "ledger_query_failed",
      );
      return NextResponse.json(
        {
          ok: false,
          results: body,
          coreReady: true,
          error: missing ? "ledger_unavailable" : "query_failed",
        },
        { status: missing ? 503 : 500 },
      );
    }

    const results = mapCompanySellerResultsFromRpc(data);
    return NextResponse.json({
      ok: Boolean(results?.ok),
      results,
      coreReady: true,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        results: companySellerResultsUnavailable("unexpected_error"),
      },
      { status: 500 },
    );
  }
}
