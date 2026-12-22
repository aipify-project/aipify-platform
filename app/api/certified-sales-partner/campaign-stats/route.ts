import { NextResponse } from "next/server";
import {
  loadOwnCampaignStats,
  parseCampaignStatsPeriod,
  type CampaignStatsClient,
} from "@/lib/certified-sales-partner/campaign-stats";
import { resolveCspPartnerScope } from "@/lib/certified-sales-partner/partner-scoped-read";
import { requireApprovedCspOperationalSessionAccess } from "@/lib/certified-sales-partner/seller-operational-access";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Own campaign statistics for the signed-in seller.
 * Partner identity comes from the session. Failed reads stay unavailable, never invented zeros.
 */
export async function GET(request: Request) {
  try {
    const gate = await requireApprovedCspOperationalSessionAccess();
    if (!gate.ok) return gate.response;

    const url = new URL(request.url);
    const parsedPeriod = parseCampaignStatsPeriod({
      dateFrom: url.searchParams.get("dateFrom"),
      dateTo: url.searchParams.get("dateTo"),
      productKey: url.searchParams.get("productKey"),
    });
    if (!parsedPeriod.ok) {
      return NextResponse.json(
        { error: "campaign_stats_invalid_period" },
        { status: 400, headers: NO_STORE },
      );
    }

    const scope = await resolveCspPartnerScope(gate.access.userId);
    if (!scope.ok) {
      if (scope.reason === "partner_not_found") {
        return NextResponse.json(
          { found: false, backend_ready: true, error: "partner_not_found" },
          { status: 404, headers: NO_STORE },
        );
      }
      if (scope.reason === "partner_not_active") {
        return NextResponse.json({ error: "partner_not_active" }, { status: 403, headers: NO_STORE });
      }
      return NextResponse.json({ error: "campaign_stats_load_failed" }, { status: 500, headers: NO_STORE });
    }

    const stats = await loadOwnCampaignStats(
      createServiceRoleClient() as unknown as CampaignStatsClient,
      scope.partnerId,
      parsedPeriod.period,
    );
    if (!stats) {
      return NextResponse.json(
        { found: true, backend_ready: true, stats: null, error: "campaign_stats_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }

    return NextResponse.json({ found: true, backend_ready: true, stats }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "campaign_stats_load_failed" }, { status: 500, headers: NO_STORE });
  }
}
