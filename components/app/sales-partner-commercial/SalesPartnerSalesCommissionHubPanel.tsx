"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Wallet,
  ShoppingBag,
  Calculator,
  Package,
  Landmark,
  FileSpreadsheet,
  Download,
  PackagePlus,
  RefreshCw,
  Link2,
  Plug,
} from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SalesPartnerProductCommissionPanel } from "./SalesPartnerProductCommissionPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import type { MerchantLedgerStatusKind } from "@/lib/sales-partner-commercial-product/merchant-ledger-status";
import type { DashboardResultsView } from "@/lib/sales-partner-commercial-product/dashboard-results";
import type { Agent2ResultsSummary } from "@/lib/sales-partner-commercial-product/merchant-ledger-contracts";
import {
  formatLedgerCount,
  formatLedgerMoneyMinor,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import {
  parseSalesCommissionCenterTab,
  SALES_COMMISSION_RULES_REDIRECT,
  salesCommissionCenterTabHref,
  type SalesCommissionCenterTab,
} from "@/lib/sales-partner-commercial-product/sales-commission-center-tabs";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  locale?: string;
};

type KpiCard = {
  id: string;
  label: string;
  href: string;
  value: ReactNode;
  hint: string | null;
  icon: typeof Wallet;
};

export function SalesPartnerSalesCommissionHubPanel({
  labels,
  licenseActive,
  locale = "en",
}: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const tab = useMemo(
    () => parseSalesCommissionCenterTab(params.get("tab")),
    [params],
  );

  useEffect(() => {
    if (params.get("tab") === "rules") {
      router.replace(SALES_COMMISSION_RULES_REDIRECT);
    }
  }, [params, router]);

  const [ledgerKind, setLedgerKind] = useState<MerchantLedgerStatusKind | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [results, setResults] = useState<DashboardResultsView | null>(null);
  const [summary, setSummary] = useState<Agent2ResultsSummary | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  const ledgerSurface =
    tab === "sales" || tab === "commissions" || tab === "settlements" ? tab : null;

  useEffect(() => {
    if (!licenseActive || !ledgerSurface) {
      setLedgerKind(null);
      return;
    }
    let cancelled = false;
    setLedgerLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/ledger?surface=${ledgerSurface}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          status?: { kind?: MerchantLedgerStatusKind };
        } | null;
        if (cancelled) return;
        setLedgerKind(data?.status?.kind ?? "error");
      } catch {
        if (!cancelled) setLedgerKind("error");
      } finally {
        if (!cancelled) setLedgerLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, ledgerSurface]);

  useEffect(() => {
    if (!licenseActive || tab !== "overview") {
      return;
    }
    let cancelled = false;
    setOverviewLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/ledger?surface=sales`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          results?: DashboardResultsView;
          agent2?: { resultsSummary?: Agent2ResultsSummary | null };
        } | null;
        if (cancelled) return;
        if (res.ok && data?.ok && data.results) {
          setResults(data.results);
          setSummary(data.agent2?.resultsSummary ?? null);
        } else {
          setResults(null);
          setSummary(null);
        }
      } catch {
        if (!cancelled) {
          setResults(null);
          setSummary(null);
        }
      } finally {
        if (!cancelled) setOverviewLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, tab]);

  const tiles: Array<{
    id: SalesCommissionCenterTab;
    label: string;
    icon: typeof ShoppingBag;
  }> = [
    { id: "overview", label: labels.salesHubTabOverview, icon: Wallet },
    { id: "sales", label: labels.salesHubTabSales, icon: ShoppingBag },
    { id: "commissions", label: labels.salesHubTabCommissions, icon: Calculator },
    { id: "products", label: labels.salesHubTabProducts, icon: Package },
    { id: "settlements", label: labels.salesHubTabSettlements, icon: Landmark },
    { id: "reports", label: labels.salesHubTabReports, icon: FileSpreadsheet },
  ];

  const unverified = labels.salesHubKpiUnverifiedValue;
  const displayLocale = locale || "en";
  const currency = results?.kpis.currency ?? null;
  const emptyVerified = results?.kind === "empty";
  const unavailable = !results || results.kind === "unavailable" || results.kind === "core_pending";
  const earnedCurrency =
    summary && Object.keys(summary.earnedCommissionMinorByCurrency).find((c) => /^[A-Z]{3}$/.test(c));
  const paidCurrency =
    summary && Object.keys(summary.paidSettlementMinorByCurrency).find((c) => /^[A-Z]{3}$/.test(c));
  const moneyCurrency = currency ?? earnedCurrency ?? paidCurrency ?? null;

  function moneyValue(amount: number | null): { value: ReactNode; hint: string | null } {
    if (overviewLoading) {
      return {
        value: (
          <span className="inline-flex h-8 min-h-8 items-center" aria-busy="true">
            <AipifyLoader size="xs" centered={false} showActivePulse={false} />
          </span>
        ),
        hint: null,
      };
    }
    if (unavailable) {
      return { value: unverified, hint: labels.salesHubKpiUnavailableHint };
    }
    return {
      value: ledgerNumericText(
        formatLedgerMoneyMinor(emptyVerified ? 0 : amount, moneyCurrency, displayLocale),
        unverified,
      ),
      hint: null,
    };
  }

  function countValue(amount: number | null): { value: ReactNode; hint: string | null } {
    if (overviewLoading) {
      return {
        value: (
          <span className="inline-flex h-8 min-h-8 items-center" aria-busy="true">
            <AipifyLoader size="xs" centered={false} showActivePulse={false} />
          </span>
        ),
        hint: null,
      };
    }
    if (unavailable) {
      return { value: unverified, hint: labels.salesHubKpiUnavailableHint };
    }
    return {
      value: ledgerNumericText(formatLedgerCount(emptyVerified ? 0 : amount), unverified),
      hint: null,
    };
  }

  const revenueDisp = moneyValue(results?.kpis.netRevenueMinor ?? null);
  const salesDisp = countValue(results?.kpis.confirmedSalesCount ?? null);
  const earnedDisp = moneyValue(
    summary
      ? (earnedCurrency ? summary.earnedCommissionMinorByCurrency[earnedCurrency]! : 0)
      : results?.kpis.commissionEarnedMinor ?? null,
  );
  const pendingDisp = countValue(summary?.pendingQualificationCount ?? null);
  const readyDisp = countValue(summary?.readySettlementCount ?? null);
  const paidDisp = moneyValue(
    summary && paidCurrency ? summary.paidSettlementMinorByCurrency[paidCurrency]! : null,
  );

  const kpis: KpiCard[] = [
    {
      id: "revenue_ex_vat",
      label: labels.salesHubKpiRevenueExVat,
      href: salesCommissionCenterTabHref("sales"),
      value: revenueDisp.value,
      hint: revenueDisp.hint,
      icon: Wallet,
    },
    {
      id: "confirmed_sales",
      label: labels.salesHubKpiConfirmedSales,
      href: salesCommissionCenterTabHref("sales"),
      value: salesDisp.value,
      hint: salesDisp.hint,
      icon: ShoppingBag,
    },
    {
      id: "earned_commissions",
      label: labels.salesHubKpiEarnedCommissions,
      href: salesCommissionCenterTabHref("commissions"),
      value: earnedDisp.value,
      hint: earnedDisp.hint,
      icon: Calculator,
    },
    {
      id: "pending_qualification",
      label: labels.salesHubKpiPendingQualification,
      href: salesCommissionCenterTabHref("commissions"),
      value: pendingDisp.value,
      hint: pendingDisp.hint,
      icon: RefreshCw,
    },
    {
      id: "ready_for_settlement",
      label: labels.salesHubKpiReadyForSettlement,
      href: salesCommissionCenterTabHref("settlements"),
      value: readyDisp.value,
      hint: readyDisp.hint,
      icon: Landmark,
    },
    {
      id: "paid_in_period",
      label: labels.salesHubKpiPaidInPeriod,
      href: salesCommissionCenterTabHref("settlements"),
      value: paidDisp.value,
      hint: paidDisp.hint,
      icon: FileSpreadsheet,
    },
  ];

  function emptyCtas(surface: "sales" | "commissions" | "settlements") {
    if (surface === "sales") {
      return (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/app/sales-partner/marketing?tab=links"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7950DF] px-4 text-sm font-medium text-white"
          >
            <Link2 className="h-4 w-4" aria-hidden />
            {labels.salesHubCtaSalesLinks}
          </Link>
          <Link
            href="/app/sales-partner/settings?tab=tracking"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] bg-white px-4 text-sm font-medium text-[#172033]"
          >
            <Plug className="h-4 w-4" aria-hidden />
            {labels.salesHubCtaIntegrations}
          </Link>
        </div>
      );
    }
    if (surface === "commissions") {
      return (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={salesCommissionCenterTabHref("products")}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7950DF] px-4 text-sm font-medium text-white"
          >
            <Package className="h-4 w-4" aria-hidden />
            {labels.salesHubCtaProducts}
          </Link>
          <Link
            href={salesCommissionCenterTabHref("sales")}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] bg-white px-4 text-sm font-medium text-[#172033]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden />
            {labels.salesHubCtaViewSales}
          </Link>
        </div>
      );
    }
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={salesCommissionCenterTabHref("commissions")}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#7950DF] px-4 text-sm font-medium text-white"
        >
          <Calculator className="h-4 w-4" aria-hidden />
          {labels.salesHubCtaViewCommissions}
        </Link>
      </div>
    );
  }

  function ledgerBody(surface: "sales" | "commissions" | "settlements") {
    if (ledgerLoading || ledgerKind == null) {
      return (
        <div className="flex min-h-[72px] items-center justify-center">
          <AipifyLoader size="sm" centered showActivePulse={false} />
        </div>
      );
    }
    if (ledgerKind === "error") {
      return (
        <div className="space-y-2">
          <AipifyStatusBadge kind="needs_attention" label={labels.salesHubDataUnavailable} />
          <p className="text-sm text-[#64748B]">{labels.salesHubDataUnavailableBody}</p>
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] bg-white px-4 text-sm font-medium text-[#172033]"
            onClick={() => {
              setLedgerKind(null);
              setLedgerLoading(true);
              void fetch(`/api/app/sales-partner/ledger?surface=${surface}`, {
                credentials: "same-origin",
                cache: "no-store",
              })
                .then((r) => r.json())
                .then((data) => setLedgerKind(data?.status?.kind ?? "error"))
                .catch(() => setLedgerKind("error"))
                .finally(() => setLedgerLoading(false));
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {labels.retry}
          </button>
        </div>
      );
    }
    if (ledgerKind === "core_writer_pending") {
      return (
        <div className="space-y-2">
          <AipifyStatusBadge kind="needs_attention" label={labels.salesHubNotReadyTitle} />
          <p className="text-sm text-[#64748B]">{labels.salesHubNotReadyBody}</p>
          {emptyCtas(surface)}
        </div>
      );
    }
    if (ledgerKind === "empty") {
      const title =
        surface === "sales"
          ? labels.salesHubEmptySalesTitle
          : surface === "settlements"
            ? labels.salesHubEmptySettlementsTitle
            : labels.salesHubEmptyCommissionsTitle;
      const body =
        surface === "sales"
          ? labels.salesHubEmptySalesBody
          : surface === "settlements"
            ? labels.salesHubEmptySettlementsBody
            : labels.salesHubEmptyCommissionsBody;
      return (
        <div className="space-y-2">
          <AipifyStatusBadge kind="completed" label={title} />
          <p className="text-sm text-[#64748B]">{body}</p>
          {emptyCtas(surface)}
        </div>
      );
    }
    return <p className="text-sm text-[#64748B]">{labels.commissionLedgerWaiting}</p>;
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="rounded-[1rem] border border-[#E1E5EB] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
            <Wallet className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[#172033] sm:text-[1.65rem]">
              {labels.salesHubTitle}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[#64748B]">
              {labels.salesHubSubtitle}
            </p>
          </div>
        </div>
        <nav
          className="mt-5 flex flex-wrap gap-2"
          aria-label={labels.salesHubTitle}
        >
          {tiles.map((t) => {
            const selected = t.id === tab;
            const Icon = t.icon;
            return (
              <Link
                key={t.id}
                href={salesCommissionCenterTabHref(t.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                  selected
                    ? "border-2 border-[#16A34A] bg-white text-[#172033]"
                    : "border border-[#E1E5EB] bg-white text-[#172033]"
                }`}
                aria-current={selected ? "page" : undefined}
              >
                <Icon className="h-4 w-4 text-[#7950DF]" aria-hidden />
                {t.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {!licenseActive ? (
        <p className="rounded-xl border border-[#E1E5EB] bg-white px-4 py-3 text-sm text-[#64748B]">
          {labels.licenseUnavailable}
        </p>
      ) : null}

      {licenseActive && tab === "overview" ? (
        <div className="space-y-4">
          <section
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
            aria-label={labels.salesHubKpiRegion}
          >
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={kpi.id}
                  href={kpi.href}
                  className="flex min-h-[110px] flex-col justify-between rounded-xl border border-[#E1E5EB] bg-white p-4 shadow-sm transition hover:border-[#7950DF]/40"
                >
                  <div className="flex items-start gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <p className="text-xs font-medium text-[#64748B]">{kpi.label}</p>
                  </div>
                  <p className="mt-2 text-[1.65rem] font-semibold tabular-nums text-[#172033]">
                    {kpi.value}
                  </p>
                  {kpi.hint ? (
                    <p className="mt-1 text-xs text-[#64748B]">{kpi.hint}</p>
                  ) : (
                    <p className="mt-1 text-xs text-transparent">.</p>
                  )}
                </Link>
              );
            })}
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="rounded-xl border border-[#E1E5EB] bg-white p-5 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-[#172033]">
                {labels.salesHubChartTitle}
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">{labels.salesHubChartEmpty}</p>
              <div
                className="mt-4 flex h-[300px] items-center justify-center rounded-xl border border-dashed border-[#DDD6FE] bg-[#F0EAFE]"
                role="img"
                aria-label={labels.salesHubChartEmpty}
              >
                <p className="max-w-sm px-4 text-center text-sm text-[#64748B]">
                  {labels.salesHubChartEmpty}
                </p>
              </div>
            </section>
            <section className="rounded-xl border border-[#E1E5EB] bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-[#172033]">
                {labels.salesHubFollowUpTitle}
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">{labels.salesHubFollowUpEmpty}</p>
              <div className="mt-4 space-y-2">
                <Link
                  href={salesCommissionCenterTabHref("products")}
                  className="flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] px-3 text-sm font-medium text-[#172033]"
                >
                  <PackagePlus className="h-4 w-4 text-[#7950DF]" aria-hidden />
                  {labels.salesHubCtaProducts}
                </Link>
                <Link
                  href="/app/sales-partner/settings?tab=tracking"
                  className="flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] px-3 text-sm font-medium text-[#172033]"
                >
                  <Plug className="h-4 w-4 text-[#7950DF]" aria-hidden />
                  {labels.salesHubCtaIntegrations}
                </Link>
                <Link
                  href={salesCommissionCenterTabHref("settlements")}
                  className="flex min-h-10 items-center gap-2 rounded-xl border border-[#E1E5EB] px-3 text-sm font-medium text-[#172033]"
                >
                  <Download className="h-4 w-4 text-[#7950DF]" aria-hidden />
                  {labels.salesHubCtaSettlements}
                </Link>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {licenseActive && tab === "products" ? (
        <div className="space-y-4">
          <SalesPartnerProductCommissionPanel labels={labels} locale={locale} />
          <p className="text-sm text-[#64748B]">
            {labels.sellerCommissionTermsFinancialSeparation}{" "}
            <Link
              href={SALES_COMMISSION_RULES_REDIRECT}
              className="font-medium text-[#6366F1] underline-offset-2 hover:underline"
            >
              {labels.sellerCommissionTermsTab}
            </Link>
          </p>
        </div>
      ) : null}

      {licenseActive && tab === "reports" ? (
        <section className="rounded-xl border border-[#E1E5EB] bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-[#172033]">{labels.salesHubReportsTitle}</h2>
          <p className="mt-2 text-sm text-[#64748B]">{labels.salesHubReportsBody}</p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                { type: "sales", name: labels.salesHubReportSales },
                { type: "commissions", name: labels.salesHubReportCommissions },
                { type: "settlements", name: labels.salesHubReportSettlements },
                { type: "sellers", name: labels.salesHubReportSellers },
                { type: "products", name: labels.salesHubReportProducts },
                { type: "refunds", name: labels.salesHubReportRefunds },
              ] as const
            ).map((report) => (
              <li key={report.type}>
                <a
                  href={`/api/app/sales-partner/reports?type=${report.type}`}
                  className="flex min-h-12 items-center gap-2 rounded-xl border border-[#E1E5EB] px-3 text-sm font-medium text-[#172033] transition hover:border-[#7950DF]/40 hover:bg-[#F0EAFE]/40"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[#7950DF]" aria-hidden />
                  {report.name}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#64748B]">{labels.salesHubReportsBody}</p>
        </section>
      ) : null}

      {licenseActive &&
      (tab === "sales" || tab === "commissions" || tab === "settlements") ? (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <h2 className="font-semibold text-[#172033]">
            {tab === "sales"
              ? labels.salesHubTabSales
              : tab === "settlements"
                ? labels.salesHubTabSettlements
                : labels.salesHubTabCommissions}
          </h2>
          {ledgerBody(tab)}
        </section>
      ) : null}

      <ProductOfAipifyFooter module="sales_partner" contentKey="sales_commission_hub" />
    </div>
  );
}
