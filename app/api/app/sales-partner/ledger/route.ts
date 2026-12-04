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
  MERCHANT_LEDGER_CORE_READY,
  resolveMerchantLedgerStatus,
  type MerchantLedgerSurface,
} from "@/lib/sales-partner-commercial-product/merchant-ledger-status";
import { buildDashboardResultsView } from "@/lib/sales-partner-commercial-product/dashboard-results";
import {
  MERCHANT_LEDGER_RPC,
  buildAgent2ResultsSummary,
  mapConversionEventsToActivity,
  type MerchantCommissionLedgerRow,
  type MerchantConversionListRow,
  type MerchantSettlementListRow,
} from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";

const SURFACES: MerchantLedgerSurface[] = ["sales", "commissions", "settlements"];

function asArray<T>(value: unknown, key: string): T[] {
  if (!value || typeof value !== "object") return [];
  const bag = value as Record<string, unknown>;
  return Array.isArray(bag[key]) ? (bag[key] as T[]) : [];
}

/**
 * Merchant ledger — fail-closed until SCC readers YES-applied
 * (MERCHANT_LEDGER_CORE_READY). When ready, calls Core list RPCs only.
 * Never invents sales/commission rows.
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

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const url = new URL(request.url);
    const raw = url.searchParams.get("surface");
    const surface = SURFACES.includes(raw as MerchantLedgerSurface)
      ? (raw as MerchantLedgerSurface)
      : "sales";

    if (!MERCHANT_LEDGER_CORE_READY) {
      const status = resolveMerchantLedgerStatus(surface);
      const results = buildDashboardResultsView({
        sales: resolveMerchantLedgerStatus("sales"),
        commissions: resolveMerchantLedgerStatus("commissions"),
        series: null,
        kpis: null,
      });
      return NextResponse.json({
        ok: true,
        status,
        rows: [],
        results,
        agent2: {
          activity: [],
          resultsSummary: null,
        },
        handoff: "agent4_sales_commission_center_readers",
        coreReady: false,
      });
    }

    const rpcName =
      surface === "commissions"
        ? MERCHANT_LEDGER_RPC.listCommissionLedger
        : surface === "settlements"
          ? MERCHANT_LEDGER_RPC.listSettlements
          : MERCHANT_LEDGER_RPC.listConversionEvents;

    const { data, error } = await supabase.rpc(rpcName, {
      p_program_key: "tenant_commercial",
      p_limit: 100,
    });

    if (error) {
      const status = resolveMerchantLedgerStatus(surface, { error: true });
      return NextResponse.json(
        {
          ok: false,
          status,
          rows: [],
          error: error.message,
          access_state: "database_execution_error",
          coreReady: true,
        },
        { status: 500 },
      );
    }

    const payload = data && typeof data === "object" ? data : {};
    const rows =
      surface === "commissions"
        ? asArray<MerchantCommissionLedgerRow>(payload, "entries")
        : surface === "settlements"
          ? asArray<MerchantSettlementListRow>(payload, "settlements")
          : asArray<MerchantConversionListRow>(payload, "events");

    const status = resolveMerchantLedgerStatus(surface, { rowCount: rows.length });

    let activity = mapConversionEventsToActivity(
      surface === "sales" ? (rows as MerchantConversionListRow[]) : [],
    );
    let ledgerRows: MerchantCommissionLedgerRow[] = [];
    let settlementRows: MerchantSettlementListRow[] = [];

    if (surface === "commissions") {
      ledgerRows = rows as MerchantCommissionLedgerRow[];
    } else if (surface === "settlements") {
      settlementRows = rows as MerchantSettlementListRow[];
    } else {
      const [ledgerRes, settleRes] = await Promise.all([
        supabase.rpc(MERCHANT_LEDGER_RPC.listCommissionLedger, {
          p_program_key: "tenant_commercial",
          p_limit: 100,
        }),
        supabase.rpc(MERCHANT_LEDGER_RPC.listSettlements, {
          p_program_key: "tenant_commercial",
          p_limit: 100,
        }),
      ]);
      ledgerRows = asArray<MerchantCommissionLedgerRow>(ledgerRes.data, "entries");
      settlementRows = asArray<MerchantSettlementListRow>(settleRes.data, "settlements");
      activity = mapConversionEventsToActivity(rows as MerchantConversionListRow[]);
    }

    const resultsSummary = buildAgent2ResultsSummary(ledgerRows, settlementRows);
    const results = buildDashboardResultsView({
      sales: resolveMerchantLedgerStatus("sales", {
        rowCount: surface === "sales" ? rows.length : undefined,
      }),
      commissions: resolveMerchantLedgerStatus("commissions", {
        rowCount: ledgerRows.length,
      }),
      series: null,
      kpis: null,
    });

    return NextResponse.json({
      ok: true,
      status,
      rows,
      results,
      agent2: {
        activity,
        resultsSummary,
      },
      handoff: "agent2_activity_results_contract",
      coreReady: true,
      definition:
        surface === "commissions"
          ? "merchant_commission_ledger_from_conversion_events_v1"
          : surface === "settlements"
            ? "merchant_settlements_v1"
            : "merchant_conversion_events_v1",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load ledger";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
