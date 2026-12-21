import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { loadSellerMerchantLedgerForPanel } from "@/lib/sales-partner-commercial-product/seller-merchant-ledger-load";
import {
  MERCHANT_LEDGER_CORE_READY,
  resolveMerchantLedgerStatus,
  type MerchantLedgerSurface,
} from "@/lib/sales-partner-commercial-product/merchant-ledger-status";
import { buildDashboardResultsView } from "@/lib/sales-partner-commercial-product/dashboard-results";
import {
  MERCHANT_LEDGER_RPC,
  buildAgent2ResultsSummary,
  buildMonthlySeriesFromConversions,
  mapConversionEventsToActivity,
  mapSettlementRowsToActivity,
  type Agent2ActivityFeedItem,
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

function pickPrimaryCurrency(
  byCurrency: Record<string, number>,
  fallback: string | null,
): string | null {
  const keys = Object.keys(byCurrency).filter((c) => /^[A-Z]{3}$/.test(c));
  if (keys.length === 1) return keys[0]!;
  if (fallback && /^[A-Z]{3}$/.test(fallback)) return fallback;
  return keys[0] ?? null;
}

function sumCurrencyBag(byCurrency: Record<string, number>, currency: string | null): number {
  if (!currency) return Object.values(byCurrency).reduce((a, b) => a + b, 0);
  return byCurrency[currency] ?? 0;
}

function mergeActivityByTime(
  conversion: Agent2ActivityFeedItem[],
  settlement: Agent2ActivityFeedItem[],
): Agent2ActivityFeedItem[] {
  return [...conversion, ...settlement].sort((a, b) => {
    const ta = Date.parse(a.occurredAt);
    const tb = Date.parse(b.occurredAt);
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return tb - ta;
  });
}

/**
 * Merchant ledger — Core list RPCs when MERCHANT_LEDGER_CORE_READY.
 * Agent 2 Activity/Results consume agent2.activity + agent2.resultsSummary.
 * Never invents sales/commission rows.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const panelAccess = await resolveCommercialPanelAccess({
      prefer: "auto",
      includeMembershipSummary: false,
    });
    if (panelAccess.kind === "allowed" && panelAccess.source === "tenant_seller") {
      const loaded = await loadSellerMerchantLedgerForPanel({ supabase });
      if (!loaded.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: loaded.reason,
            rows: [],
            sellerOverview: null,
          },
          {
            status: loaded.reason === "unavailable" ? 503 : 403,
            headers: { "Cache-Control": "no-store" },
          },
        );
      }
      return NextResponse.json(
        {
          ok: true,
          access_source: "tenant_seller",
          sellerOverview: {
            definition: "merchant_seller_overview_v1",
            events: loaded.events,
            settlements: loaded.settlements,
          },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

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
          sellerOverview: null,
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
          error: "ledger_unavailable",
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

    let conversionRows: MerchantConversionListRow[] = [];
    let ledgerRows: MerchantCommissionLedgerRow[] = [];
    let settlementRows: MerchantSettlementListRow[] = [];

    if (surface === "commissions") {
      ledgerRows = rows as MerchantCommissionLedgerRow[];
    } else if (surface === "settlements") {
      settlementRows = rows as MerchantSettlementListRow[];
    } else {
      conversionRows = rows as MerchantConversionListRow[];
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
    }

    if (surface !== "sales") {
      const convRes = await supabase.rpc(MERCHANT_LEDGER_RPC.listConversionEvents, {
        p_program_key: "tenant_commercial",
        p_limit: 100,
      });
      conversionRows = asArray<MerchantConversionListRow>(convRes.data, "events");
      if (surface === "commissions") {
        const settleRes = await supabase.rpc(MERCHANT_LEDGER_RPC.listSettlements, {
          p_program_key: "tenant_commercial",
          p_limit: 100,
        });
        settlementRows = asArray<MerchantSettlementListRow>(settleRes.data, "settlements");
      }
      if (surface === "settlements") {
        const ledgerRes = await supabase.rpc(MERCHANT_LEDGER_RPC.listCommissionLedger, {
          p_program_key: "tenant_commercial",
          p_limit: 100,
        });
        ledgerRows = asArray<MerchantCommissionLedgerRow>(ledgerRes.data, "entries");
      }
    }

    const activity = mergeActivityByTime(
      mapConversionEventsToActivity(conversionRows),
      mapSettlementRowsToActivity(settlementRows),
    );
    const resultsSummary = buildAgent2ResultsSummary(ledgerRows, settlementRows);
    const series = buildMonthlySeriesFromConversions(conversionRows);

    const primaryCurrency =
      pickPrimaryCurrency(resultsSummary.earnedCommissionMinorByCurrency, null) ??
      pickPrimaryCurrency(
        Object.fromEntries(
          conversionRows
            .filter((r) => /^[A-Z]{3}$/.test(r.currency || ""))
            .map((r) => [r.currency, 1]),
        ),
        conversionRows[0]?.currency ?? null,
      );

    const netRevenueMinor = conversionRows
      .filter((r) => !primaryCurrency || r.currency === primaryCurrency)
      .reduce((sum, r) => sum + (r.net_eligible_minor || 0), 0);

    const results = buildDashboardResultsView({
      sales: resolveMerchantLedgerStatus("sales", {
        rowCount: conversionRows.length,
      }),
      commissions: resolveMerchantLedgerStatus("commissions", {
        rowCount: ledgerRows.length,
      }),
      series,
      kpis: {
        confirmedSalesCount: conversionRows.length,
        netRevenueMinor,
        commissionEarnedMinor: sumCurrencyBag(
          resultsSummary.earnedCommissionMinorByCurrency,
          primaryCurrency,
        ),
        currency: primaryCurrency,
      },
    });

    let sellerOverview: unknown = null;
    const overviewRes = await supabase.rpc(MERCHANT_LEDGER_RPC.listSellerOverview, {
      p_program_key: "tenant_commercial",
      p_limit: 50,
    });
    if (!overviewRes.error && overviewRes.data && typeof overviewRes.data === "object") {
      const ov = overviewRes.data as Record<string, unknown>;
      if (ov.ok === true) {
        sellerOverview = {
          definition: ov.definition ?? "merchant_seller_overview_v1",
          membershipId: ov.membership_id ?? null,
          events: Array.isArray(ov.events) ? ov.events : [],
          settlements: Array.isArray(ov.settlements) ? ov.settlements : [],
        };
      }
    }

    return NextResponse.json({
      ok: true,
      status,
      rows,
      results,
      agent2: {
        activity,
        resultsSummary,
        sellerOverview,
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
      { error: "ledger_unavailable", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
