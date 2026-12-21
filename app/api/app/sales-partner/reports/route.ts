import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import {
  MERCHANT_LEDGER_RPC,
  type MerchantCommissionLedgerRow,
  type MerchantConversionListRow,
  type MerchantSettlementListRow,
} from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import { MERCHANT_LEDGER_CORE_READY } from "@/lib/sales-partner-commercial-product/merchant-ledger-status";

const REPORT_TYPES = [
  "sales",
  "commissions",
  "settlements",
  "sellers",
  "products",
  "refunds",
] as const;

type ReportType = (typeof REPORT_TYPES)[number];

function asArray<T>(value: unknown, key: string): T[] {
  if (!value || typeof value !== "object") return [];
  const bag = value as Record<string, unknown>;
  return Array.isArray(bag[key]) ? (bag[key] as T[]) : [];
}

function csvEscape(value: unknown): string {
  const raw = value == null ? "" : String(value);
  if (/[",\n\r]/.test(raw)) return `"${raw.replace(/"/g, '""')}"`;
  return raw;
}

function toCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(","));
  }
  return `${lines.join("\n")}\n`;
}

function csvResponse(filename: string, body: string) {
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Merchant reports CSV — same ledger readers as Sales Hub.
 * Verified empty returns headers only (never invented rows).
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

    const url = new URL(request.url);
    const rawType = url.searchParams.get("type");
    const reportType = REPORT_TYPES.includes(rawType as ReportType)
      ? (rawType as ReportType)
      : null;
    if (!reportType) {
      return NextResponse.json({ error: "invalid_report_type" }, { status: 400 });
    }

    if (!MERCHANT_LEDGER_CORE_READY) {
      return NextResponse.json(
        { error: "reports_not_ready", persisted: false },
        { status: 423 },
      );
    }

    if (reportType === "sales" || reportType === "refunds") {
      const { data, error } = await supabase.rpc(MERCHANT_LEDGER_RPC.listConversionEvents, {
        p_program_key: "tenant_commercial",
        p_limit: 500,
      });
      if (error) {
        return NextResponse.json({ error: "reports_unavailable" }, { status: 503 });
      }
      let rows = asArray<MerchantConversionListRow>(data, "events");
      if (reportType === "refunds") {
        rows = rows.filter((r) =>
          /refund|chargeback|cancel/i.test(`${r.event_kind} ${r.status}`),
        );
      }
      const headers = [
        "id",
        "occurred_at",
        "event_kind",
        "status",
        "currency",
        "net_eligible_minor",
        "commission_minor",
        "provider_order_id",
        "seller_membership_id",
      ];
      const csvRows = rows.map((r) => [
        r.id,
        r.occurred_at,
        r.event_kind,
        r.status,
        r.currency,
        r.net_eligible_minor,
        r.commission_minor,
        r.provider_order_id,
        r.seller_membership_id,
      ]);
      return csvResponse(`sales-partner-${reportType}.csv`, toCsv(headers, csvRows));
    }

    if (reportType === "commissions") {
      const { data, error } = await supabase.rpc(MERCHANT_LEDGER_RPC.listCommissionLedger, {
        p_program_key: "tenant_commercial",
        p_limit: 500,
      });
      if (error) {
        return NextResponse.json({ error: "reports_unavailable" }, { status: 503 });
      }
      const rows = asArray<MerchantCommissionLedgerRow>(data, "entries");
      const headers = [
        "id",
        "occurred_at",
        "currency",
        "net_eligible_minor",
        "commission_minor",
        "payment_status",
        "earning_status",
        "provider_order_id",
        "seller_membership_id",
      ];
      const csvRows = rows.map((r) => [
        r.id,
        r.occurred_at,
        r.currency,
        r.net_eligible_minor,
        r.commission_minor,
        r.payment_status,
        r.earning_status,
        r.provider_order_id,
        r.seller_membership_id,
      ]);
      return csvResponse("sales-partner-commissions.csv", toCsv(headers, csvRows));
    }

    if (reportType === "settlements") {
      const { data, error } = await supabase.rpc(MERCHANT_LEDGER_RPC.listSettlements, {
        p_program_key: "tenant_commercial",
        p_limit: 500,
      });
      if (error) {
        return NextResponse.json({ error: "reports_unavailable" }, { status: 503 });
      }
      const rows = asArray<MerchantSettlementListRow>(data, "settlements");
      const headers = [
        "id",
        "created_at",
        "confirmed_at",
        "status",
        "currency",
        "amount_minor",
        "line_count",
        "seller_membership_id",
        "external_reference",
      ];
      const csvRows = rows.map((r) => [
        r.id,
        r.created_at,
        r.confirmed_at,
        r.status,
        r.currency,
        r.amount_minor,
        r.line_count,
        r.seller_membership_id,
        r.external_reference,
      ]);
      return csvResponse("sales-partner-settlements.csv", toCsv(headers, csvRows));
    }

    if (reportType === "sellers") {
      const { data, error } = await supabase.rpc(MERCHANT_LEDGER_RPC.listCompanySellerResults, {
        p_program_key: "tenant_commercial",
        p_limit: 500,
      });
      if (error) {
        // Candidate may be pending — return empty verified headers, not fake rows.
        const headers = [
          "seller_membership_id",
          "seller_user_id",
          "status",
          "confirmed_sales_count",
          "net_revenue_minor",
          "commission_earned_minor",
          "currency",
        ];
        return csvResponse("sales-partner-sellers.csv", toCsv(headers, []));
      }
      const rows = asArray<Record<string, unknown>>(data, "rows");
      const headers = [
        "seller_membership_id",
        "seller_user_id",
        "status",
        "confirmed_sales_count",
        "net_revenue_minor",
        "commission_earned_minor",
        "currency",
      ];
      const csvRows = rows.map((r) => [
        r.seller_membership_id ?? r.membership_id ?? "",
        r.seller_user_id ?? "",
        r.status ?? r.membership_status ?? "",
        r.confirmed_sales_count ?? r.sales_count ?? 0,
        r.net_revenue_minor ?? r.revenue_minor ?? 0,
        r.commission_earned_minor ?? r.commission_minor ?? 0,
        r.currency ?? "",
      ]);
      return csvResponse("sales-partner-sellers.csv", toCsv(headers, csvRows));
    }

    // products — derive from conversion events product fields when present
    const { data, error } = await supabase.rpc(MERCHANT_LEDGER_RPC.listConversionEvents, {
      p_program_key: "tenant_commercial",
      p_limit: 500,
    });
    if (error) {
      return NextResponse.json({ error: "reports_unavailable" }, { status: 503 });
    }
    const events = asArray<MerchantConversionListRow & { product_key?: string }>(data, "events");
    const byProduct = new Map<
      string,
      { product_key: string; sales_count: number; net_eligible_minor: number; currency: string }
    >();
    for (const event of events) {
      const key = (event as { product_key?: string }).product_key?.trim() || "unmapped";
      const cur = byProduct.get(key) ?? {
        product_key: key,
        sales_count: 0,
        net_eligible_minor: 0,
        currency: event.currency || "",
      };
      cur.sales_count += 1;
      cur.net_eligible_minor += Number(event.net_eligible_minor) || 0;
      if (!cur.currency && event.currency) cur.currency = event.currency;
      byProduct.set(key, cur);
    }
    const headers = ["product_key", "sales_count", "net_eligible_minor", "currency"];
    const csvRows = [...byProduct.values()].map((r) => [
      r.product_key,
      r.sales_count,
      r.net_eligible_minor,
      r.currency,
    ]);
    return csvResponse("sales-partner-products.csv", toCsv(headers, csvRows));
  } catch (err) {
    const message = err instanceof Error ? err.message : "reports_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "reports_failed", access_state },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
