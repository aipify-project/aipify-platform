import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPlatformSupportTicketCounts } from "@/lib/platform-portal/support-tickets-read-adapter";
import { loadDailyCommerceMetricsForDashboard } from "@/lib/platform-portal/load-daily-commerce-metrics";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", code: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const profile = await getPlatformProfile(supabase);
    if (!profile) {
      return NextResponse.json(
        { error: "Forbidden", code: "forbidden" },
        { status: 403, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc("get_platform_portal_dashboard");

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 403, headers: NO_STORE },
      );
    }

    const inbox = await getPlatformSupportTicketCounts(supabase);
    const supportInbox = inbox.ok
      ? {
          state: "value" as const,
          open: inbox.counts.open,
          waiting: inbox.counts.waiting,
          resolved_or_closed: inbox.counts.resolved_or_closed,
          source: inbox.source,
        }
      : { state: "unavailable" as const };

    const payload =
      data && typeof data === "object" && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : {};

    const daily = await loadDailyCommerceMetricsForDashboard();

    return NextResponse.json(
      {
        ...payload,
        checked_at: new Date().toISOString(),
        support_inbox: supportInbox,
        daily_commerce: {
          timezone: daily.timezone,
          day_start: daily.dayStartIso,
          day_end: daily.dayEndIso,
          refreshed_at: daily.refreshedAtIso,
          todays_sales_count: daily.todaysSalesCount,
          todays_sales_gross: daily.todaysSalesGrossDisplay,
          todays_sales_currency: daily.todaysSalesCurrency,
          todays_new_customers: daily.todaysNewCustomers,
          rolling_24h: {
            window_start: daily.rolling24h.windowStartIso,
            window_end: daily.rolling24h.windowEndIso,
            sales_count: daily.rolling24h.salesCount,
            sales_gross: daily.rolling24h.salesGrossDisplay,
            sales_currency: daily.rolling24h.salesCurrency,
            new_customers: daily.rolling24h.newCustomers,
          },
          recent_sales: daily.recentSales.map((sale) => ({
            provider_event_id: sale.providerEventId,
            organization_id: sale.organizationId,
            amount_major: sale.amountMajor,
            currency: sale.currency,
            paid_at: sale.paidAtIso,
            product_key: sale.productKey,
            payment_status: sale.paymentStatus,
            provider: sale.provider,
          })),
        },
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load platform dashboard." },
      { status: 500, headers: NO_STORE },
    );
  }
}
