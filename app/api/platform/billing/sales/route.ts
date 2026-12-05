import {
  buildPlatformSalesList,
  mapPaymentEventToSaleRow,
  salesListToCsv,
} from "@/lib/platform-portal/platform-sales-list";
import { commerceProductFallbackLabel } from "@/lib/platform-portal/commerce-product-display";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPlatformProfile } from "@/lib/tenant/get-platform-profile";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform sales list — confirmed Stripe evt_* payments only.
 * Supports JSON and CSV export of the authorized filtered dataset.
 */
export async function GET(request: Request) {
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

    const url = new URL(request.url);
    const format = (url.searchParams.get("format") ?? "json").trim().toLowerCase();
    const filters = {
      q: url.searchParams.get("q") ?? undefined,
      provider: url.searchParams.get("provider") ?? undefined,
      currency: url.searchParams.get("currency") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      productKey: url.searchParams.get("product") ?? undefined,
      fromIso: url.searchParams.get("from") ?? undefined,
      toIso: url.searchParams.get("to") ?? undefined,
      limit: url.searchParams.get("limit")
        ? Number(url.searchParams.get("limit"))
        : format === "csv"
          ? 500
          : 50,
      offset: url.searchParams.get("offset")
        ? Number(url.searchParams.get("offset"))
        : 0,
    };

    const admin = createServiceRoleClient();
    const lookback = new Date(Date.now() - 366 * 24 * 60 * 60 * 1000).toISOString();
    const { data: events, error } = await admin
      .from("payment_events")
      .select("provider, event_type, provider_event_id, status, created_at, raw_payload, customer_id")
      .eq("provider", "stripe")
      .gte("created_at", lookback)
      .order("created_at", { ascending: false })
      .limit(2000);

    if (error) {
      return NextResponse.json(
        { error: "Unable to load sales." },
        { status: 500, headers: NO_STORE },
      );
    }

    const sales = [];
    for (const row of events ?? []) {
      const eventType = typeof row.event_type === "string" ? row.event_type.trim() : "";
      if (eventType && eventType !== "payment_succeeded") continue;
      const mapped = mapPaymentEventToSaleRow(row);
      if (mapped) sales.push(mapped);
    }

    const list = buildPlatformSalesList({ sales, filters });

    const orgIds = Array.from(
      new Set(list.rows.map((row) => row.organizationId).filter(Boolean) as string[]),
    );
    const customerById = new Map<
      string,
      { companyName: string | null; customerNumber: string | null }
    >();
    if (orgIds.length > 0) {
      const { data: customers } = await admin
        .from("customers")
        .select("id, company_name, customer_number")
        .in("id", orgIds);
      for (const customer of customers ?? []) {
        if (typeof customer.id !== "string") continue;
        customerById.set(customer.id, {
          companyName:
            typeof customer.company_name === "string" ? customer.company_name : null,
          customerNumber:
            typeof customer.customer_number === "string" ? customer.customer_number : null,
        });
      }
    }

    const enrichedRows = list.rows.map((row) => {
      const customer = row.organizationId ? customerById.get(row.organizationId) : undefined;
      return {
        providerEventId: row.providerEventId,
        organizationId: row.organizationId,
        customerName: customer?.companyName ?? null,
        customerNumber: customer?.customerNumber ?? null,
        amountMajor: row.amountMajor,
        currency: row.currency,
        paidAt: row.paidAtIso,
        productKey: row.productKey,
        productLabel: commerceProductFallbackLabel(row.productKey) ?? row.productKey,
        paymentStatus: row.paymentStatus,
        provider: row.provider,
        invoiceRef: row.invoiceRef,
        invoiceHref: row.invoiceRef?.startsWith("in_")
          ? `/platform/billing/invoices?invoice=${encodeURIComponent(row.invoiceRef)}`
          : null,
        customerHref: row.organizationId
          ? `/platform/customers/${row.organizationId}`
          : null,
      };
    });

    if (format === "csv") {
      // Export matches the filtered dataset (up to CSV limit), not unfiltered dump.
      const csv = salesListToCsv(list.rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          ...NO_STORE,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="aipify-sales.csv"',
        },
      });
    }

    return NextResponse.json(
      {
        total: list.total,
        grossByCurrency: list.grossByCurrency,
        rows: enrichedRows,
        refreshedAt: new Date().toISOString(),
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load sales." },
      { status: 500, headers: NO_STORE },
    );
  }
}
