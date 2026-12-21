import { NextResponse } from "next/server";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import {
  createCspListClient,
  loadCspSaleBillingIntervalsById,
  overlayCspSaleBillingIntervals,
  resolveCspPartnerScope,
} from "@/lib/certified-sales-partner/partner-scoped-read";
import { createClient } from "@/lib/supabase/server";

function saleIdsFromPayload(payload: unknown): string[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { sales?: unknown }).sales)
      ? ((payload as { sales: unknown[] }).sales)
      : [];
  return list
    .map((item) =>
      item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string"
        ? (item as { id: string }).id
        : "",
    )
    .filter(Boolean);
}

/** Partner's own qualified sales — fail-closed when CSP Core is inactive. */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const result = await callCspRpc(supabase, "csp_list_qualified_sales");
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status });
    }

    const payload = Array.isArray(result.data) ? { sales: result.data } : (result.data ?? { sales: [] });
    let withInterval = payload;
    try {
      const scope = await resolveCspPartnerScope(user.id);
      if (scope.ok) {
        const intervals = await loadCspSaleBillingIntervalsById(
          createCspListClient(),
          scope.partnerId,
          saleIdsFromPayload(payload),
        );
        withInterval = overlayCspSaleBillingIntervals(payload, intervals) as typeof payload;
      }
    } catch {
      // Interval is additive. Keep the authorized RPC list when Core has not stored it yet.
    }

    return NextResponse.json(withInterval);
  } catch {
    return NextResponse.json({ error: "sales_load_failed" }, { status: 500 });
  }
}
