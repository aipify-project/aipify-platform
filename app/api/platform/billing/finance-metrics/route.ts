import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  parsePlatformFinanceMrrPayload,
  parsePlatformFinanceSeriesPayload,
  unavailableMrrPayload,
  unavailableSeriesPayload,
  type PlatformFinanceSeriesGrain,
  type PlatformFinanceSeriesMetric,
} from "@/lib/platform-portal/finance-metrics-contract";

function isMissingRpc(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return (
    message.includes("could not find the function") ||
    message.includes("does not exist") ||
    error?.code === "PGRST202" ||
    error?.code === "42883"
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const view = (searchParams.get("view") ?? "mrr").trim().toLowerCase();
  const supabase = await createClient();

  if (view === "series") {
    const metric = (searchParams.get("metric") ?? "gross_collected_cash") as PlatformFinanceSeriesMetric;
    const grain = (searchParams.get("grain") ?? "month") as PlatformFinanceSeriesGrain;
    const to = searchParams.get("to") ?? new Date().toISOString().slice(0, 10);
    const fromDefault = new Date();
    fromDefault.setUTCMonth(fromDefault.getUTCMonth() - 11);
    const from = searchParams.get("from") ?? fromDefault.toISOString().slice(0, 10);

    const { data, error } = await supabase.rpc("get_platform_finance_metric_series", {
      p_metric: metric,
      p_from: from,
      p_to: to,
      p_grain: grain,
    });

    if (error) {
      if (isMissingRpc(error)) {
        return NextResponse.json(unavailableSeriesPayload(metric, "metric_series_feed_not_wired"));
      }
      return NextResponse.json(
        unavailableSeriesPayload(metric, "metric_series_read_failed"),
        { status: 500 },
      );
    }

    return NextResponse.json(parsePlatformFinanceSeriesPayload(data));
  }

  const { data, error } = await supabase.rpc("get_platform_finance_mrr_by_currency");
  if (error) {
    if (isMissingRpc(error)) {
      return NextResponse.json(unavailableMrrPayload("recurring_subscription_mrr_feed_not_wired"));
    }
    return NextResponse.json(unavailableMrrPayload("mrr_feed_read_failed"), { status: 500 });
  }

  return NextResponse.json(parsePlatformFinanceMrrPayload(data));
}
