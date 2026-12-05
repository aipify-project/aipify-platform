"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  ChevronRight,
  CreditCard,
  Headset,
  LayoutDashboard,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  buildPlatformPortalLabels,
  parsePlatformPortalDashboard,
  type PlatformPortalDashboard,
} from "@/lib/platform-portal";
import {
  toPlatformDashboardLiveView,
  type LiveCount,
  type PlatformDashboardLiveView,
} from "@/lib/platform-portal/dashboard-live-view";
import {
  localizeDashboardSalePaymentStatus,
  localizeDashboardSaleProduct,
} from "@/lib/platform-portal/dashboard-sale-labels";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";
import { mapLookupLabel } from "@/lib/platform-portal/business-language";
import type { PlatformNavGroupConfig } from "@/lib/platform/build-nav";
import {
  DASHBOARD_HUB_TABS,
  DASHBOARD_PERIODS,
  dashboardHubHref,
  dashboardPeriodToFinanceSeriesParams,
  parseDashboardHubTab,
  parseDashboardPeriod,
  type DashboardHubTab,
  type DashboardHubTabId,
  type DashboardPeriodId,
} from "@/lib/platform/dashboard-hub";
import { formatEconomyMoney } from "@/lib/platform/economy-display";
import {
  PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE,
  PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE,
  formatCurrencyMapDisplay,
  parsePlatformFinanceMrrPayload,
  parsePlatformFinanceSeriesPayload,
  type PlatformFinanceMrrPayload,
  type PlatformFinanceSeriesPayload,
} from "@/lib/platform-portal/finance-metrics-contract";
import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { PlatformLayoutClasses } from "@/lib/design";
import type { PlatformSuperAdminInsightLabels } from "@/lib/super-portal/platform-insight-labels";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { FinanceCashSeriesChart } from "@/components/platform/billing/FinanceCashSeriesChart";
import PlatformSuperAdminInsightPanel from "./PlatformSuperAdminInsightPanel";

type PlatformPortalDashboardPanelProps = {
  labels: ReturnType<typeof buildPlatformPortalLabels>["dashboard"];
  hubLabels: ReturnType<typeof buildPlatformPortalLabels>["dashboardHub"];
  navGroups: PlatformNavGroupConfig[];
  locale: string;
  initialTab?: string | null;
  initialPeriod?: string | null;
  /** Present only when server confirmed active super_admin + verified 2FA + recovery codes. */
  superAdminInsightLabels?: PlatformSuperAdminInsightLabels | null;
};

const TAB_ICONS: Record<DashboardHubTab["icon"], LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "trending-up": TrendingUp,
  "building-2": Building2,
  package: Package,
  headset: Headset,
  activity: Activity,
};

type MetricVariant = "neutral" | "success" | "warning" | "danger";

const METRIC_VARIANT_STYLES: Record<
  MetricVariant,
  { card: string; label: string; value: string; marker: string }
> = {
  neutral: {
    card: "border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900/50",
    label: "text-slate-500 dark:text-slate-400",
    value: "text-slate-900 dark:text-slate-100",
    marker: "bg-slate-400 ring-slate-200 dark:bg-slate-500 dark:ring-slate-700",
  },
  success: {
    card: "border-emerald-200/90 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/35",
    label: "text-emerald-800/80 dark:text-emerald-300/90",
    value: "text-emerald-950 dark:text-emerald-50",
    marker: "bg-emerald-500 ring-emerald-200 dark:bg-emerald-400 dark:ring-emerald-900",
  },
  warning: {
    card: "border-amber-200/90 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/35",
    label: "text-amber-800/80 dark:text-amber-300/90",
    value: "text-amber-950 dark:text-amber-50",
    marker: "bg-amber-500 ring-amber-200 dark:bg-amber-400 dark:ring-amber-900",
  },
  danger: {
    card: "border-rose-200/90 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/35",
    label: "text-rose-800/80 dark:text-rose-300/90",
    value: "text-rose-950 dark:text-rose-50",
    marker: "bg-rose-500 ring-rose-200 dark:bg-rose-400 dark:ring-rose-900",
  },
};

/** Problem/waiting counts: zero is healthy; non-zero uses the elevated variant. */
function countVariant(
  count: number,
  elevated: "warning" | "danger" = "warning",
): "success" | "warning" | "danger" {
  return count === 0 ? "success" : elevated;
}

function MetricCard({
  label,
  value,
  hint,
  scope,
  variant = "neutral",
  href,
  actionLabel,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  scope?: string;
  variant?: MetricVariant;
  href?: string;
  actionLabel?: string;
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}) {
  const styles = METRIC_VARIANT_STYLES[variant];
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {Icon ? (
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]">
              <Icon className="h-3.5 w-3.5" aria-hidden />
            </span>
          ) : null}
          <dt className={`text-xs font-medium uppercase tracking-wide ${styles.label}`}>{label}</dt>
        </div>
        {variant === "warning" || variant === "danger" || variant === "success" ? (
          <AttentionStatusIcon variant={variant} />
        ) : null}
      </div>
      <dd className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${styles.value}`}>
        {value}
      </dd>
      {hint ? <p className={`mt-1 text-xs leading-snug ${styles.label}`}>{hint}</p> : null}
      {scope ? <p className={`mt-1 text-xs leading-snug ${styles.label}`}>{scope}</p> : null}
      {href && actionLabel ? (
        <span className={`mt-auto pt-2 text-xs font-medium ${styles.label}`}>{actionLabel}</span>
      ) : null}
    </>
  );

  const className = `flex h-full min-h-[7.5rem] flex-col rounded-xl border px-4 py-3.5 shadow-sm ${styles.card}`;

  if (href) {
    return (
      <Link href={href} className={`${className} transition hover:shadow-md`} data-variant={variant}>
        {body}
      </Link>
    );
  }

  return (
    <div className={className} data-variant={variant}>
      {body}
    </div>
  );
}

const ATTENTION_ICON_STYLES: Record<"success" | "warning" | "danger", string> = {
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-rose-600 dark:text-rose-400",
};

function AttentionStatusIcon({ variant }: { variant: "success" | "warning" | "danger" }) {
  const className = `h-4 w-4 shrink-0 ${ATTENTION_ICON_STYLES[variant]}`;

  if (variant === "success") {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0Zm3.78 5.97-4.34 4.35a.75.75 0 0 1-1.06 0L4.22 8.16a.75.75 0 0 1 1.06-1.06l1.63 1.63 3.81-3.82a.75.75 0 1 1 1.06 1.06Z" />
      </svg>
    );
  }

  if (variant === "danger") {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm-.75 4.75a.75.75 0 0 1 1.5 0v3.5a.75.75 0 0 1-1.5 0v-3.5Zm.75 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575L6.457 1.047ZM8 5a.75.75 0 0 0-.75.75v3.5a.75.75 0 0 0 1.5 0v-3.5A.75.75 0 0 0 8 5Zm0 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" />
    </svg>
  );
}

const FINANCE_NAV_ROUTES = [
  {
    href: "/platform/billing/invoices",
    icon: "invoices",
    labelKey: "invoices",
  },
  {
    href: "/platform/billing/payment-providers",
    icon: "providers",
    labelKey: "paymentProviders",
  },
  {
    href: "/platform/billing/accounting-integration",
    icon: "accounting",
    labelKey: "accountingIntegration",
  },
] as const;

function flattenNavLinks(navGroups: PlatformNavGroupConfig[]) {
  return navGroups.flatMap((group) => group.items);
}

function FinanceNavIcon({ kind }: { kind: (typeof FINANCE_NAV_ROUTES)[number]["icon"] }) {
  const className = "h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400";

  if (kind === "invoices") {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M2 1.75A.75.75 0 0 1 2.75 1h8.5a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-1.14.643L9 13.563l-1.86 1.33a.75.75 0 0 1-.88 0L4.4 13.563l-1.86 1.33A.75.75 0 0 1 1.4 14.25V1.75c0-.192.168.1.2.75ZM4.75 4a.75.75 0 0 0 0 1.5h4.5a.75.75 0 0 0 0-1.5h-4.5ZM4 7.25a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 4 7.25ZM4.75 9a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5h-2.5Z" />
      </svg>
    );
  }

  if (kind === "providers") {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M1.5 3.5A1.5 1.5 0 0 1 3 2h10a1.5 1.5 0 0 1 1.5 1.5v2A1.5 1.5 0 0 1 13 7H3A1.5 1.5 0 0 1 1.5 5.5v-2ZM3 3a.5.5 0 0 0-.5.5v2a.5.5 0 0 0 .5.5h10a.5.5 0 0 0 .5-.5v-2A.5.5 0 0 0 13 3H3Zm-.5 6A1.5 1.5 0 0 1 4 7.5h8A1.5 1.5 0 0 1 13.5 9v2a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 11V9ZM4 8.5a.5.5 0 0 0-.5.5v2a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5V9a.5.5 0 0 0-.5-.5H4Z" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8.75 1.75a.75.75 0 0 0-1.5 0V3H4.75A1.75 1.75 0 0 0 3 4.75v6.5c0 .966.784 1.75 1.75 1.75h6.5A1.75 1.75 0 0 0 13 11.25v-6.5A1.75 1.75 0 0 0 11.25 3H8.75V1.75ZM4.75 4.5a.25.25 0 0 0-.25.25v6.5c0 .172.16.0.3.25h6.5a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25h-6.5ZM5.5 7a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5A.75.75 0 0 1 5.5 7Zm0 2.5a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1-.75-.75Z" />
    </svg>
  );
}

function FinanceNavCard({
  href,
  label,
  actionLabel,
  icon,
}: {
  href: string;
  label: string;
  actionLabel: string;
  icon: (typeof FINANCE_NAV_ROUTES)[number]["icon"];
}) {
  const styles = METRIC_VARIANT_STYLES.neutral;

  return (
    <Link
      href={href}
      className={`block rounded-xl border px-3.5 py-3 shadow-sm transition hover:border-slate-300 hover:shadow-md dark:hover:border-slate-600 ${styles.card}`}
      data-variant="neutral"
      data-finance-nav={icon}
    >
      <div className="flex items-center gap-2">
        <FinanceNavIcon kind={icon} />
        <span className={`min-w-0 truncate text-xs font-medium uppercase tracking-wide ${styles.label}`}>
          {label}
        </span>
      </div>
      <span className={`mt-1.5 block text-sm font-semibold ${styles.value}`}>{actionLabel}</span>
    </Link>
  );
}

const PARTNER_NAV_ROUTES = [
  {
    href: "/platform/billing/growth-partner-attribution",
    icon: "attribution",
  },
  {
    href: "/platform/billing/commissions",
    icon: "commissions",
  },
] as const;

function resolveNavLink(navGroups: PlatformNavGroupConfig[], href: string) {
  return flattenNavLinks(navGroups).find((item) => item.href === href) ?? null;
}

function PartnerNavIcon({ kind }: { kind: (typeof PARTNER_NAV_ROUTES)[number]["icon"] }) {
  const className = "h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400";

  if (kind === "attribution") {
    return (
      <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 1.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6.5 4.5a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM3.25 13.5A4.75 4.75 0 0 1 8 8.75a4.75 4.75 0 0 1 4.75 4.75.75.75 0 0 1-1.5 0A3.25 3.25 0 0 0 8 10.25 3.25 3.25 0 0 0 4.75 13.5a.75.75 0 0 1-1.5 0Z" />
        <path d="M12.78 2.22a.75.75 0 0 1 0 1.06l-1.5 1.5a.75.75 0 1 1-1.06-1.06l1.5-1.5a.75.75 0 0 1 1.06 0ZM14.25 5.5a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h2Z" />
      </svg>
    );
  }

  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M2.5 3.75A1.75 1.75 0 0 1 4.25 2h7.5A1.75 1.75 0 0 1 13.5 3.75v8.5A1.75 1.75 0 0 1 11.75 14h-7.5A1.75 1.75 0 0 1 2.5 12.25v-8.5ZM4.25 3.5a.25.25 0 0 0-.25.25v8.5c0 .172.16.0.3.25h7.5a.25.25 0 0 0 .25-.25v-8.5a.25.25 0 0 0-.25-.25h-7.5ZM5 6.25A.75.75 0 0 1 5.75 5.5h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 5 6.25Zm0 2.5a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5A.75.75 0 0 1 5 8.75Z" />
    </svg>
  );
}

function PartnerNavCard({
  href,
  label,
  actionLabel,
  icon,
}: {
  href: string;
  label: string;
  actionLabel: string;
  icon: (typeof PARTNER_NAV_ROUTES)[number]["icon"];
}) {
  const styles = METRIC_VARIANT_STYLES.neutral;

  return (
    <Link
      href={href}
      className={`block rounded-xl border px-4 py-3.5 shadow-sm transition hover:border-slate-300 hover:shadow-md dark:hover:border-slate-600 ${styles.card}`}
      data-variant="neutral"
      data-partner-nav={icon}
    >
      <div className="flex items-center gap-2">
        <PartnerNavIcon kind={icon} />
        <span className={`min-w-0 truncate text-xs font-medium uppercase tracking-wide ${styles.label}`}>
          {label}
        </span>
      </div>
      <span className={`mt-2 block text-sm font-semibold ${styles.value}`}>{actionLabel}</span>
    </Link>
  );
}

function countText(count: LiveCount, unavailable: string): string {
  return count.state === "value" ? String(count.value) : unavailable;
}

function formatSalesGross(
  gross: LiveCount,
  currency: string | null,
  locale: string,
  unavailable: string,
): string {
  if (gross.state !== "value") return unavailable;
  const money = formatEconomyMoney({
    amount: gross.value,
    currency,
    locale,
    scale: "major",
  });
  return money.state === "value" ? money.text : unavailable;
}

function formatSaleAmount(
  amountMajor: number | null,
  currency: string | null,
  locale: string,
  unavailable: string,
): string {
  if (amountMajor == null || !currency) return unavailable;
  const money = formatEconomyMoney({
    amount: amountMajor,
    currency,
    locale,
    scale: "major",
  });
  return money.state === "value" ? money.text : unavailable;
}

function formatTodaysSalesHint(
  live: PlatformDashboardLiveView,
  labels: PlatformPortalDashboardPanelProps["labels"],
): string {
  const countPart =
    live.todaysSalesCount.state === "value"
      ? `${live.todaysSalesCount.value}`
      : labels.unavailable;
  return `${labels.defTodaysSales}: ${countPart}`;
}

function formatRollingSalesHint(
  live: PlatformDashboardLiveView,
  labels: PlatformPortalDashboardPanelProps["labels"],
): string {
  const countPart =
    live.rolling24hSalesCount.state === "value"
      ? `${live.rolling24hSalesCount.value}`
      : labels.unavailable;
  return `${labels.defRolling24hSales}: ${countPart}`;
}

function countCardVariant(
  count: LiveCount,
  elevated: "warning" | "danger" = "warning",
): MetricVariant {
  if (count.state !== "value") return "neutral";
  return countVariant(count.value, elevated);
}


export function PlatformPortalDashboardPanel({
  labels,
  hubLabels,
  navGroups,
  locale,
  initialTab = null,
  initialPeriod = null,
  superAdminInsightLabels = null,
}: PlatformPortalDashboardPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<DashboardHubTabId>(() =>
    parseDashboardHubTab(initialTab),
  );
  const [period, setPeriod] = useState<DashboardPeriodId>(() =>
    parseDashboardPeriod(initialPeriod),
  );
  const [dashboard, setDashboard] = useState<PlatformPortalDashboard | null>(null);
  const [live, setLive] = useState<PlatformDashboardLiveView | null>(null);
  const [financeMrr, setFinanceMrr] = useState<PlatformFinanceMrrPayload | null>(null);
  const [cashSeries, setCashSeries] = useState<PlatformFinanceSeriesPayload | null>(null);
  const [mrrSeries, setMrrSeries] = useState<PlatformFinanceSeriesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    setLoading(true);
    setDashboard(null);
    setLive(null);

    const seriesParams = dashboardPeriodToFinanceSeriesParams(period);
    const seriesUrl =
      `/api/platform/billing/finance-metrics?view=series&metric=gross_collected_cash` +
      `&grain=${seriesParams.grain}&from=${seriesParams.from}&to=${seriesParams.to}`;
    const mrrSeriesUrl =
      `/api/platform/billing/finance-metrics?view=series&metric=mrr` +
      `&grain=${seriesParams.grain}&from=${seriesParams.from}&to=${seriesParams.to}`;

    try {
      const [res, mrrRes, seriesRes, mrrSeriesRes] = await Promise.all([
        fetch("/api/platform-portal/dashboard"),
        fetch("/api/platform/billing/finance-metrics?view=mrr"),
        fetch(seriesUrl),
        fetch(mrrSeriesUrl),
      ]);
      if (!res.ok) {
        setLoadError(true);
        return;
      }

      let payload: unknown;
      try {
        payload = await res.json();
      } catch {
        setLoadError(true);
        return;
      }

      const parsed = parsePlatformPortalDashboard(payload);
      if (!parsed) {
        setLoadError(true);
        return;
      }

      setDashboard(parsed);
      setLive(toPlatformDashboardLiveView(payload));

      if (mrrRes.ok) {
        try {
          setFinanceMrr(parsePlatformFinanceMrrPayload(await mrrRes.json()));
        } catch {
          setFinanceMrr(null);
        }
      } else {
        setFinanceMrr(null);
      }

      if (seriesRes.ok) {
        try {
          setCashSeries(parsePlatformFinanceSeriesPayload(await seriesRes.json()));
        } catch {
          setCashSeries(null);
        }
      } else {
        setCashSeries(null);
      }

      if (mrrSeriesRes.ok) {
        try {
          setMrrSeries(parsePlatformFinanceSeriesPayload(await mrrSeriesRes.json()));
        } catch {
          setMrrSeries(null);
        }
      } else {
        setMrrSeries(null);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
  }, [load]);

  const setHubNav = useCallback(
    (nextTab: DashboardHubTabId, nextPeriod: DashboardPeriodId) => {
      setActiveTab(nextTab);
      setPeriod(nextPeriod);
      router.replace(dashboardHubHref(nextTab, nextPeriod), { scroll: false });
    },
    [router],
  );

  const hubChrome = (
    <div data-dashboard-hub="v1" className="mb-5 space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <nav aria-label={hubLabels.tabsAria} className="flex flex-wrap gap-2" data-dashboard-tabs="v1">
          {DASHBOARD_HUB_TABS.map((tab) => {
            const Icon = TAB_ICONS[tab.icon];
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHubNav(tab.id, period)}
                aria-current={selected ? "page" : undefined}
                className={[
                  "inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition",
                  selected
                    ? "border-2 border-[#16A34A] bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
                ].join(" ")}
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]">
                  <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                </span>
                {hubLabels.tabs[tab.id]}
              </button>
            );
          })}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={hubLabels.periodAria}
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
          >
            {DASHBOARD_PERIODS.map((id) => {
              const selected = period === id;
              const label =
                id === "7d"
                  ? hubLabels.period7d
                  : id === "30d"
                    ? hubLabels.period30d
                    : hubLabels.period12m;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setHubNav(activeTab, id)}
                  aria-pressed={selected}
                  className={[
                    "h-8 rounded-lg px-3 text-xs font-semibold transition",
                    selected
                      ? "border border-[#16A34A] bg-[#F0FDF4] text-[#166534]"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400",
                  ].join(" ")}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {hubLabels.refresh}
          </button>
        </div>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{hubLabels.periodNote}</p>
    </div>
  );

  if (loading) {
    return (
      <PlatformPageFrame className="flex min-h-[60vh] items-center justify-center">
        <AipifyLoader centered label={labels.loading} />
      </PlatformPageFrame>
    );
  }

  if (loadError || !dashboard || !live) {
    return (
      <PlatformPageFrame>
        {hubChrome}
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 shadow-sm sm:flex-row sm:items-start sm:justify-between dark:border-rose-800/80 dark:bg-rose-950/40"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700 dark:bg-rose-900/70 dark:text-rose-300"
              aria-hidden="true"
            >
              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.168 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6.75a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6.75Zm0 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clipRule="evenodd"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-rose-950 dark:text-rose-50">
                {labels.loadErrorTitle}
              </h2>
              <p className="mt-1 text-sm text-rose-800/90 dark:text-rose-200/90">
                {labels.loadErrorMessage}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-900 shadow-sm transition hover:bg-rose-100 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-50 dark:hover:bg-rose-900"
          >
            {labels.retry}
          </button>
        </div>
      </PlatformPageFrame>
    );
  }

  const financeNavCards = FINANCE_NAV_ROUTES.map((route) => ({
    ...route,
    label: labels[route.labelKey],
  }));

  const partnerNavCards = PARTNER_NAV_ROUTES.flatMap((route) => {
    const item = resolveNavLink(navGroups, route.href);
    if (!item) return [];
    return [{ ...route, label: item.label }];
  });
  const activityUpdates = dashboard.product_deployment_updates.slice(0, 5);
  const checkedLabel = formatPlatformDateTimeShort(live.checkedAt, {
    locale,
    emptyFallback: labels.unavailable,
    invalidFallback: labels.unavailable,
  });

  const salesRefreshedLabel = formatPlatformDateTimeShort(live.salesRefreshedAt, {
    locale,
    emptyFallback: labels.unavailable,
    invalidFallback: labels.unavailable,
  });

  const attentionItems = [
    {
      key: "support-critical",
      label: labels.criticalSupport,
      href: "/platform/support",
      count: live.supportCritical,
      elevated: "danger" as const,
    },
    {
      key: "support-open",
      label: labels.openSupportWorkload,
      href: "/platform/support",
      count: live.supportOpen,
      elevated: "warning" as const,
    },
    {
      key: "orgs",
      label: labels.organizationsRequiringAttention,
      href: "/platform/customers",
      count: live.organizationsAttention,
      elevated: "warning" as const,
    },
    {
      key: "past-due",
      label: labels.paymentPastDue,
      href: "/platform/subscriptions",
      count: live.pastDue,
      elevated: "danger" as const,
    },
  ];
  const attentionActionable = attentionItems.filter(
    (item): item is (typeof attentionItems)[number] & { count: { state: "value"; value: number } } =>
      item.count.state === "value" && item.count.value > 0,
  );
  const attentionUnavailable = attentionItems.some((item) => item.count.state !== "value");

  const showOverview = activeTab === "overview";
  const showSales = activeTab === "overview" || activeTab === "sales";
  const showCustomers = activeTab === "overview" || activeTab === "customers";
  const showProducts = activeTab === "overview" || activeTab === "products";
  const showSupport = activeTab === "overview" || activeTab === "support";
  const showOperations = activeTab === "overview" || activeTab === "operations";

  return (
    <PlatformPageFrame>
      <header className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{hubLabels.title}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>{hubLabels.subtitle}</p>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {labels.lastChecked}: {checkedLabel}
        </p>
      </header>

      {hubChrome}

      {superAdminInsightLabels && showOverview ? (
        <PlatformSuperAdminInsightPanel labels={superAdminInsightLabels} />
      ) : null}

      {showOverview ? (
        <section
          className={`${PlatformLayoutClasses.card} mb-5`}
          data-area="attention"
          aria-label={hubLabels.attentionTitle}
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {hubLabels.attentionTitle}
          </h2>
          {attentionActionable.length === 0 && !attentionUnavailable ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {hubLabels.attentionAllClear}
            </p>
          ) : null}
          {attentionActionable.length === 0 && attentionUnavailable ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {hubLabels.attentionPartial}
            </p>
          ) : null}
          {attentionActionable.length > 0 ? (
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {attentionActionable.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="flex h-12 items-center gap-3 px-1 transition hover:bg-slate-50 dark:hover:bg-slate-900/40"
                  >
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7C3AED]">
                      <AttentionStatusIcon variant={item.elevated} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.label}
                    </span>
                    <span className="tabular-nums text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {item.count.state === "value" ? item.count.value : labels.unavailable}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {attentionUnavailable && attentionActionable.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {hubLabels.attentionPartial}
            </p>
          ) : null}
        </section>
      ) : null}

      {showSales ? (
        <section
          className={PlatformLayoutClasses.card}
          data-area="sales-revenue"
          aria-label={labels.salesRevenueTitle}
        >
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {labels.salesRevenueTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {labels.salesRevenueSubtitle}
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {labels.lastSuccessfulRefresh}: {salesRefreshedLabel}
            </p>
          </div>
          <dl className={PlatformLayoutClasses.metricGrid}>
            <MetricCard
              icon={ShoppingCart}
              label={labels.rolling24hSales}
              value={formatSalesGross(
                live.rolling24hSalesGross,
                live.rolling24hSalesCurrency,
                locale,
                labels.unavailable,
              )}
              hint={formatRollingSalesHint(live, labels)}
              scope={labels.scopeRolling24h}
              variant="neutral"
              href="/platform/billing/sales"
              actionLabel={labels.openAllSales}
            />
            <MetricCard
              icon={CreditCard}
              label={labels.todaysSales}
              value={formatSalesGross(
                live.todaysSalesGross,
                live.todaysSalesCurrency,
                locale,
                labels.unavailable,
              )}
              hint={formatTodaysSalesHint(live, labels)}
              scope={labels.scopeTodayOslo}
              variant="neutral"
              href="/platform/billing/sales"
              actionLabel={labels.openTodaysSales}
            />
            <MetricCard
              icon={Users}
              label={labels.todaysNewCustomers}
              value={countText(live.todaysNewCustomers, labels.unavailable)}
              hint={labels.defTodaysNewCustomers}
              scope={labels.scopeCustomerOrganizations}
              variant="neutral"
              href="/platform/customers"
              actionLabel={labels.openTodaysNewCustomers}
            />
            <MetricCard
              icon={Building2}
              label={labels.rolling24hNewCustomers}
              value={countText(live.rolling24hNewCustomers, labels.unavailable)}
              hint={labels.defRolling24hNewCustomers}
              scope={labels.scopeRolling24h}
              variant="neutral"
              href="/platform/customers"
              actionLabel={labels.openTodaysNewCustomers}
            />
            <MetricCard
              icon={AlertTriangle}
              label={labels.organizationsRequiringAttention}
              value={countText(live.organizationsAttention, labels.unavailable)}
              hint={labels.defAttention}
              scope={labels.scopeCustomerOrganizations}
              variant={countCardVariant(live.organizationsAttention)}
              href="/platform/customers"
              actionLabel={labels.openCustomers}
            />
            <MetricCard
              icon={Headset}
              label={labels.criticalSupport}
              value={countText(live.supportCritical, labels.unavailable)}
              hint={labels.defSupportCritical}
              scope={labels.scopeSupportInbox}
              variant="neutral"
              href="/platform/support"
              actionLabel={labels.openSupport}
            />
          </dl>

          {activeTab === "overview" || activeTab === "sales" ? (
            <div
              className="mt-5 grid gap-4 xl:grid-cols-12"
              data-area="sales-period-series"
            >
              <div className="xl:col-span-8">
                <FinanceCashSeriesChart
                  series={cashSeries}
                  locale={locale}
                  unavailable={
                    cashSeries?.state === "unavailable"
                      ? hubLabels.periodSeriesUnavailable
                      : labels.unavailable
                  }
                  title={hubLabels.salesTrendTitle}
                  hint={
                    financeMrr?.cashVsAccountingNote ?? PLATFORM_FINANCE_CASH_VS_ACCOUNTING_NOTE
                  }
                  periodLabel={
                    period === "7d"
                      ? hubLabels.period7d
                      : period === "30d"
                        ? hubLabels.period30d
                        : hubLabels.period12m
                  }
                  verifiedZeroLabel="0"
                />
                <div className="mt-4">
                  <FinanceCashSeriesChart
                    series={mrrSeries}
                    locale={locale}
                    unavailable={
                      mrrSeries?.state === "unavailable"
                        ? hubLabels.periodSeriesUnavailable
                        : labels.unavailable
                    }
                    title={hubLabels.mrrLabel}
                    hint={PLATFORM_FINANCE_MRR_SNAPSHOT_NOTE}
                    periodLabel={
                      period === "7d"
                        ? hubLabels.period7d
                        : period === "30d"
                          ? hubLabels.period30d
                          : hubLabels.period12m
                    }
                    verifiedZeroLabel="0"
                  />
                </div>
              </div>
              <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white px-4 py-4 dark:border-slate-700 dark:bg-slate-950">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {hubLabels.mrrArrTitle}
                </h3>
                <dl className="mt-3 grid gap-3">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">
                      {hubLabels.mrrLabel}
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {financeMrr
                        ? formatCurrencyMapDisplay(
                            financeMrr.mrrByCurrency,
                            financeMrr.mrrState,
                            hubLabels.mrrArrUnavailable,
                            (amount, currency) => formatAppMoney(amount, currency, locale),
                          )
                        : hubLabels.mrrArrUnavailable}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">
                      {hubLabels.arrLabel}
                    </dt>
                    <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {financeMrr
                        ? formatCurrencyMapDisplay(
                            financeMrr.arrByCurrency,
                            financeMrr.mrrState,
                            hubLabels.mrrArrUnavailable,
                            (amount, currency) => formatAppMoney(amount, currency, locale),
                          )
                        : hubLabels.mrrArrUnavailable}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {financeMrr?.mrrDefinition ?? hubLabels.mrrArrUnavailable}
                </p>
                <Link
                  href="/platform/billing"
                  className="mt-3 inline-flex text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
                >
                  {labels.openAllSales}
                </Link>
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {labels.latestSalesTitle}
              </h3>
              <Link
                href="/platform/billing/sales"
                className="text-xs font-medium text-slate-600 underline-offset-2 hover:underline dark:text-slate-300"
              >
                {labels.openAllSales}
              </Link>
            </div>
            {live.recentSales.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">{labels.latestSalesEmpty}</p>
            ) : (
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
                {live.recentSales.slice(0, 8).map((sale) => (
                  <li
                    key={sale.providerEventId}
                    className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {localizeDashboardSaleProduct({
                          productKey: sale.productKey,
                          labels: labels.saleProducts,
                          unknownLabel: labels.unknownProduct,
                        })}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatPlatformDateTimeShort(sale.paidAt, {
                          locale,
                          emptyFallback: labels.unavailable,
                          invalidFallback: labels.unavailable,
                        })}
                        {" · "}
                        {labels.saleProviders[sale.provider] ?? labels.unavailable}
                        {" · "}
                        {localizeDashboardSalePaymentStatus({
                          paymentStatus: sale.paymentStatus,
                          labels: labels.salePaymentStatuses,
                          unknownLabel: labels.unavailable,
                        })}
                      </p>
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatSaleAmount(
                        sale.amountMajor,
                        sale.currency,
                        locale,
                        labels.unavailable,
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : null}

      {showSupport || showCustomers ? (
        <section className={PlatformLayoutClasses.card} data-area="top-kpis" aria-label={labels.title}>
          <dl className={PlatformLayoutClasses.metricGrid}>
            {showSupport ? (
              <>
                <MetricCard
                  label={labels.openSupportWorkload}
                  value={countText(live.supportOpen, labels.unavailable)}
                  hint={labels.defSupportOpen}
                  scope={labels.scopeSupportInbox}
                  variant={countCardVariant(live.supportOpen)}
                  href="/platform/support"
                  actionLabel={labels.openSupport}
                />
                <MetricCard
                  label={labels.waitingForReply}
                  value={countText(live.supportWaiting, labels.unavailable)}
                  hint={labels.defSupportWaiting}
                  scope={labels.scopeSupportInbox}
                  variant={countCardVariant(live.supportWaiting)}
                  href="/platform/support"
                  actionLabel={labels.openSupport}
                />
                <MetricCard
                  label={labels.criticalSupport}
                  value={countText(live.supportCritical, labels.unavailable)}
                  hint={labels.defSupportCritical}
                  scope={labels.scopeSupportInbox}
                  variant="neutral"
                  href="/platform/support"
                  actionLabel={labels.openSupport}
                />
                <MetricCard
                  label={hubLabels.supportResolved}
                  value={countText(live.supportResolved, labels.unavailable)}
                  hint={labels.scopeSupportInbox}
                  scope={labels.scopeSupportInbox}
                  variant="neutral"
                  href="/platform/support"
                  actionLabel={labels.openSupport}
                />
              </>
            ) : null}
            {showCustomers ? (
              <>
                <MetricCard
                  label={labels.organizationsRequiringAttention}
                  value={countText(live.organizationsAttention, labels.unavailable)}
                  hint={labels.defAttention}
                  scope={labels.scopeCustomerOrganizations}
                  variant={countCardVariant(live.organizationsAttention)}
                  href="/platform/customers"
                  actionLabel={labels.openCustomers}
                />
                <MetricCard
                  label={labels.activeSubscriptions}
                  value={countText(live.activeAgreements, labels.unavailable)}
                  hint={labels.defActiveAgreements}
                  scope={labels.scopeCustomerAgreements}
                  variant="neutral"
                  href="/platform/subscriptions"
                  actionLabel={labels.openAgreements}
                />
                <MetricCard
                  label={labels.paymentPastDue}
                  value={countText(live.pastDue, labels.unavailable)}
                  hint={labels.defPastDue}
                  scope={labels.scopeAllSubscriptions}
                  variant={countCardVariant(live.pastDue, "danger")}
                  href="/platform/subscriptions"
                  actionLabel={labels.openAgreements}
                />
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

      {showCustomers || showProducts ? (
        <section className={PlatformLayoutClasses.card} data-area="scope-context">
          <dl className={PlatformLayoutClasses.metricGrid}>
            {(showCustomers || showOverview) && (
              <>
                <MetricCard
                  label={labels.customerOrganizations}
                  value={countText(live.organizationsTotal, labels.unavailable)}
                  hint={labels.defOrganizations}
                  scope={labels.scopeCustomerOrganizations}
                  href="/platform/customers"
                  actionLabel={labels.openCustomers}
                />
                <MetricCard
                  label={labels.healthyRatio}
                  value={
                    live.healthyRatioPct.state === "value"
                      ? `${live.healthyRatioPct.value}%`
                      : labels.unavailable
                  }
                  hint={labels.defHealthy}
                  scope={labels.scopeCustomerOrganizations}
                  href="/platform/customer-success"
                  actionLabel={labels.openModule}
                />
                <MetricCard
                  label={labels.paymentTrialing}
                  value={countText(live.trialing, labels.unavailable)}
                  hint={labels.defTrialing}
                  scope={labels.scopeAllSubscriptions}
                  href="/platform/subscriptions"
                  actionLabel={labels.openAgreements}
                />
              </>
            )}
            {(showProducts || showOverview) && (
              <>
                <MetricCard
                  label={labels.pendingReview}
                  value={countText(live.skillsPending, labels.unavailable)}
                  hint={labels.defSkillsPending}
                  scope={labels.scopeSkillsCatalog}
                  href="/platform/skills"
                  actionLabel={labels.openSkills}
                />
                <MetricCard
                  label={labels.published}
                  value={countText(live.skillsPublished, labels.unavailable)}
                  hint={labels.defSkillsPublished}
                  scope={labels.scopeSkillsCatalog}
                  href="/platform/skills"
                  actionLabel={labels.openSkills}
                />
              </>
            )}
          </dl>
          {showProducts ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 dark:border-slate-700 dark:bg-slate-900/40">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {hubLabels.productRevenueUnavailable}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Link
                  href="/platform/product"
                  className="text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
                >
                  {labels.openModule}
                </Link>
                <Link
                  href="/platform/billing/sales"
                  className="text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
                >
                  {labels.openAllSales}
                </Link>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {(showOverview || showOperations) && (
        <>
          <section
            className={PlatformLayoutClasses.card}
            data-area="aipify-live"
            aria-label={hubLabels.liveTitle}
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {hubLabels.liveTitle}
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {hubLabels.liveUnavailable}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {hubLabels.liveCoverageNote}
            </p>
            <Link
              href="/platform/analytics"
              className="mt-3 inline-flex text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
            >
              {hubLabels.openAnalytics}
            </Link>
          </section>

          <section className={PlatformLayoutClasses.card} data-area="finance-links">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {labels.financeOverviewTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{labels.financeScopeNote}</p>
            <div className={`mt-4 ${PlatformLayoutClasses.metricGridDense}`}>
              {financeNavCards.map((card) => (
                <FinanceNavCard
                  key={card.href}
                  href={card.href}
                  label={card.label}
                  actionLabel={labels.openModule}
                  icon={card.icon}
                />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/platform/operations/platform-health"
                className="text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
              >
                {hubLabels.openOperationsHealth}
              </Link>
              <Link
                href="/platform/updates"
                className="text-sm font-semibold text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
              >
                {hubLabels.openUpdates}
              </Link>
            </div>
          </section>

          {partnerNavCards.length > 0 ? (
            <section className={PlatformLayoutClasses.cardMuted} data-area="partners">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {labels.partnerProgramSummary}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {labels.partnerScopeNote}
              </p>
              <div className={`mt-4 ${PlatformLayoutClasses.navCardGrid}`}>
                {partnerNavCards.map((card) => (
                  <PartnerNavCard
                    key={card.href}
                    href={card.href}
                    label={card.label}
                    actionLabel={labels.openModule}
                    icon={card.icon}
                  />
                ))}
              </div>
            </section>
          ) : null}

          <section className={PlatformLayoutClasses.card} data-area="activity">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {labels.productDeploymentUpdates}
            </h2>
            {activityUpdates.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{labels.noUpdates}</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                {activityUpdates.map((update) => (
                  <li
                    key={update.id}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium text-slate-900 dark:text-slate-100">
                        {update.title}
                      </p>
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        {update.version ? `v${update.version}` : null}
                        {update.version && update.classification ? " · " : null}
                        {update.classification
                          ? mapLookupLabel(
                              update.classification,
                              labels.updateClassifications,
                              labels.unknownStatus,
                            )
                          : null}
                      </p>
                    </div>
                    {update.scheduled_at ? (
                      <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">
                        {new Date(update.scheduled_at).toLocaleDateString()}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <p className="text-sm text-slate-500">{labels.privacyNote}</p>
    </PlatformPageFrame>
  );
}
