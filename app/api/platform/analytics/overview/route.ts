import { NextRequest, NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc } from "@/lib/certified-sales-partner";
import { buildGlobalAnalyticsBundle } from "@/lib/global-analytics/bundle";
import { buildPlatformAnalyticsOverview } from "@/lib/platform-analytics/overview";
import { parseAnalyticsPeriod } from "@/lib/platform-analytics/period";
import { resolveGaMeasurementId } from "@/lib/product-analytics/ga4";
import { overlayCspOverviewActiveSellerStats } from "@/lib/certified-sales-partner/load-active-seller-certification-stats";
import { createClient } from "@/lib/supabase/server";

/**
 * Platform Admin analytics overview — Core aggregates only.
 * Includes Global Analytics Master V1 typed bundle (reuse contracts + Kompis slots).
 * Does not call Google Analytics Data API (would require new secrets).
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const period = parseAnalyticsPeriod(request.nextUrl.searchParams.get("period"));
    const measurementIdConfigured = Boolean(resolveGaMeasurementId());
    const [{ data: metrics, error: metricsError }, csp] = await Promise.all([
      supabase.rpc("get_platform_metrics"),
      callCspRpc(supabase, "csp_get_platform_overview"),
    ]);

    const cspOverview =
      csp.ready && csp.data && typeof csp.data === "object" && !Array.isArray(csp.data)
        ? await overlayCspOverviewActiveSellerStats({ ...(csp.data as Record<string, unknown>) })
        : csp.ready
          ? csp.data
          : null;
    const overview = buildPlatformAnalyticsOverview({
      metrics: metricsError ? null : metrics,
      metricsError: metricsError?.message ?? null,
      cspOverview,
      cspError: csp.ready ? null : csp.error ?? "csp_unavailable",
      measurementIdConfigured,
      period,
    });

    const globalAnalytics = buildGlobalAnalyticsBundle({
      overview,
      measurementIdConfigured,
    });

    return NextResponse.json(
      { ...overview, globalAnalytics },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return NextResponse.json({ error: "analytics_overview_failed" }, { status: 500 });
  }
}
