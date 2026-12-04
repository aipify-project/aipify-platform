"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import {
  ChartNoAxesCombined,
  History,
  Users,
} from "lucide-react";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import { catalogHref } from "@/lib/app-portal/customer-catalog/presentation";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { buildSeatCapacityDisplay } from "@/lib/sales-partner-commercial-product/capacity-display";
import {
  parseSalesPartnerDashboardTab,
  salesPartnerDashboardTabHref,
  type SalesPartnerDashboardTabId,
} from "@/lib/sales-partner-commercial-product/dashboard-tabs";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import { SalesPartnerDashboardTabNav } from "@/components/app/sales-partner-commercial/SalesPartnerDashboardTabNav";
import { SalesPartnerRecruitmentOverviewCard } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentOverviewCard";
import {
  SalesPartnerSetupChecklist,
  type SetupChecklistItemState,
} from "@/components/app/sales-partner-commercial/SalesPartnerSetupChecklist";
import { SalesPartnerSetupStatusSync } from "@/components/app/sales-partner-commercial/SalesPartnerSetupStatusSync";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount?: number | null;
  pendingInvitationCount?: number | null;
  organizationId: string | null;
  initialTab?: SalesPartnerDashboardTabId;
};

function KpiIcon({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]"
      aria-hidden
    >
      {children}
    </span>
  );
}

function capacityBarClass(percent: number | null): string {
  if (percent == null) return "bg-[#7950DF]";
  if (percent >= 100) return "bg-[#C24141]";
  if (percent >= 80) return "bg-[#B7791F]";
  return "bg-[#7950DF]";
}

export function SalesPartnerCommercialDashboard({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount = null,
  pendingInvitationCount = null,
  initialTab = "overview",
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pendingNav, startTransition] = useTransition();
  const urlTab = parseSalesPartnerDashboardTab(searchParams.get("tab"));
  const [activeTab, setActiveTab] = useState<SalesPartnerDashboardTabId>(initialTab);

  useEffect(() => {
    setActiveTab(urlTab);
  }, [urlTab]);

  const selectTab = useCallback(
    (tab: SalesPartnerDashboardTabId) => {
      setActiveTab(tab);
      startTransition(() => {
        router.replace(salesPartnerDashboardTabHref(tab), { scroll: false });
      });
    },
    [router],
  );

  const [active, setActive] = useState<number | null>(
    typeof activeSellerCount === "number" ? activeSellerCount : null,
  );
  const [pending, setPending] = useState<number | null>(
    typeof pendingInvitationCount === "number" ? pendingInvitationCount : null,
  );
  const [max, setMax] = useState<number | null>(
    typeof maxActiveSellers === "number" ? maxActiveSellers : null,
  );
  const [countsLoading, setCountsLoading] = useState(licenseActive);
  const [countsUnavailable, setCountsUnavailable] = useState(false);
  const [checklist, setChecklist] = useState<SetupChecklistItemState[]>([
    { id: "recruitment", complete: null },
    { id: "commission", complete: null },
    { id: "store", complete: null },
    { id: "materials", complete: null },
    { id: "invite", complete: null },
  ]);

  const refreshCounts = useCallback(() => {
    if (!licenseActive) {
      setCountsLoading(false);
      return;
    }
    setCountsLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/app/sales-partner/sellers?tab=active`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          empty_verified?: boolean;
          counts?: { active?: number; invited?: number };
          max_active_sellers?: number | null;
        } | null;
        if (!res.ok || !data?.ok || data.empty_verified === false) {
          setCountsUnavailable(true);
          return;
        }
        // Agent 4 sellers list: counts.active / invited are seller-role only.
        setActive(typeof data.counts?.active === "number" ? data.counts.active : 0);
        setPending(typeof data.counts?.invited === "number" ? data.counts.invited : 0);
        if (typeof data.max_active_sellers === "number") {
          setMax(data.max_active_sellers);
        }
        setCountsUnavailable(false);
      } catch {
        setCountsUnavailable(true);
      } finally {
        setCountsLoading(false);
      }
    })();
  }, [licenseActive]);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  const capacity = buildSeatCapacityDisplay({
    maxActiveSellers: max,
    activeSellerCount: active,
  });
  const available = capacity.kind === "configured" ? capacity.remaining : null;
  const usedPercent =
    capacity.kind === "configured" && capacity.maxActiveSellers > 0
      ? Math.min(
          100,
          Math.round((capacity.activeSellerCount / capacity.maxActiveSellers) * 100),
        )
      : null;
  const inviteComplete: boolean | null =
    countsUnavailable || countsLoading || active == null || pending == null
      ? null
      : active > 0 || pending > 0;

  function kpiValue(value: number | null): React.ReactNode {
    if (countsLoading) {
      return (
        <span className="inline-flex h-8 items-center">
          <AipifyLoader />
        </span>
      );
    }
    if (countsUnavailable || value == null) return "—";
    return value;
  }

  const tabLabels = {
    overview: labels.tabOverview,
    setup: labels.tabSetup,
    recruitment: labels.tabRecruitment,
    activity: labels.tabActivity,
    results: labels.tabResults,
  };

  const planStatusLabel = licenseActive
    ? labels.activePlanLabel.replace("{plan}", licenseLevelKey || labels.opsPlanLabel)
    : labels.licenseUnavailable;

  return (
    <div className={`${AppLayoutClasses.sectionGap} ${pendingNav ? "opacity-90" : ""}`}>
      <header className="rounded-[var(--app-radius-lg,1rem)] border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 max-w-3xl space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#172033] sm:text-[1.65rem]">
              {labels.opsDashboardTitle}
            </h1>
            <p className="text-sm leading-relaxed text-[#64748B]">{labels.opsDashboardSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AipifyStatusBadge
              kind={licenseActive ? "completed" : "needs_attention"}
              label={planStatusLabel}
            />
            {licenseActive ? (
              <Link
                href={catalogHref({ product: "sales_partner", tab: "pricing" })}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#7950DF] focus-visible:ring-2 focus-visible:ring-aipify-focus"
              >
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.upgrade"]} size={16} />
                {labels.pricingTitle}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="mt-5">
          <SalesPartnerDashboardTabNav
            active={activeTab}
            labels={tabLabels}
            onSelect={selectTab}
          />
        </div>
      </header>

      <div
        role="tabpanel"
        id={`sp-dashboard-panel-${activeTab}`}
        aria-labelledby={`sp-dashboard-tab-${activeTab}`}
      >
        {!licenseActive ? (
          <p className="rounded-xl border border-[#E0E3EB] bg-white px-4 py-3 text-sm text-[#64748B]">
            {labels.opsAwaitingFulfillment}
          </p>
        ) : null}

        {licenseActive ? (
          <SalesPartnerSetupStatusSync
            inviteComplete={inviteComplete}
            onChecklistChange={setChecklist}
          />
        ) : null}

        {licenseActive && (activeTab === "overview" || activeTab === "setup") ? (
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex gap-3 rounded-xl border border-[#E0E3EB] bg-white px-4 py-4 shadow-sm">
              <KpiIcon>
                <Users className="h-4 w-4" strokeWidth={2} />
              </KpiIcon>
              <div>
                <p className="text-xs text-[#64748B]">{labels.sellersActiveLabel}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
                  {kpiValue(active)}
                </p>
              </div>
            </div>
            <div className="flex gap-3 rounded-xl border border-[#E0E3EB] bg-white px-4 py-4 shadow-sm">
              <KpiIcon>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M9 21V9" />
                </svg>
              </KpiIcon>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#64748B]">{labels.capacityUsedLabel}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
                  {countsLoading
                    ? kpiValue(null)
                    : countsUnavailable || active == null || max == null
                      ? "—"
                      : `${active} / ${max}`}
                </p>
                {usedPercent != null && !countsUnavailable ? (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F0EAFE]">
                    <div
                      className={`h-full rounded-full ${capacityBarClass(usedPercent)}`}
                      style={{ width: `${usedPercent}%` }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
            <div className="flex gap-3 rounded-xl border border-[#E0E3EB] bg-white px-4 py-4 shadow-sm">
              <KpiIcon>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </KpiIcon>
              <div>
                <p className="text-xs text-[#64748B]">{labels.sellersAvailableLabel}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
                  {kpiValue(available)}
                </p>
              </div>
            </div>
            <div className="flex gap-3 rounded-xl border border-[#E0E3EB] bg-white px-4 py-4 shadow-sm">
              <KpiIcon>
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16v16H4z" />
                  <path d="M4 8h16M8 4v16" />
                </svg>
              </KpiIcon>
              <div>
                <p className="text-xs text-[#64748B]">{labels.sellersPendingLabel}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">
                  {kpiValue(pending)}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {licenseActive && countsUnavailable && activeTab === "overview" ? (
          <p className="text-sm text-[#64748B]" role="status">
            {labels.loadAreaFailed.replace("{area}", labels.opsCapacityLabel)}{" "}
            <button
              type="button"
              className="font-medium text-[#7950DF] underline"
              onClick={() => refreshCounts()}
            >
              {labels.retry}
            </button>
          </p>
        ) : null}

        {licenseActive && activeTab === "overview" ? (
          <div className="space-y-4">
            <SalesPartnerRecruitmentOverviewCard
              labels={labels}
              showSetupChecklist={false}
              inviteComplete={inviteComplete}
            />
            <SalesPartnerSetupChecklist
              labels={labels}
              items={checklist}
              licenseLevelKey={licenseLevelKey}
              maxActiveSellers={max}
              activeSellerCount={active}
              capacityUnavailable={countsUnavailable}
            />
          </div>
        ) : null}

        {licenseActive && activeTab === "setup" ? (
          <SalesPartnerSetupChecklist
            labels={labels}
            items={checklist}
            licenseLevelKey={licenseLevelKey}
            maxActiveSellers={max}
            activeSellerCount={active}
            capacityUnavailable={countsUnavailable}
          />
        ) : null}

        {licenseActive && activeTab === "recruitment" ? (
          <SalesPartnerRecruitmentOverviewCard
            labels={labels}
            showSetupChecklist={false}
            inviteComplete={inviteComplete}
          />
        ) : null}

        {licenseActive && activeTab === "activity" ? (
          <section className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                <History className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold text-[#172033]">{labels.activityTitle}</h2>
                <p className="mt-1 text-sm text-[#64748B]">{labels.activityEmpty}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`}
                    className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
                  >
                    {labels.activityOpenSellers}
                  </Link>
                  <Link
                    href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/messages`}
                    className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
                  >
                    {labels.activityOpenMessages}
                  </Link>
                  <Link
                    href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales`}
                    className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
                  >
                    {labels.activityOpenSales}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {licenseActive && activeTab === "results" ? (
          <section className="space-y-4">
            <div className="rounded-xl border border-[#E0E3EB] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                  <ChartNoAxesCombined className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-[#172033]">{labels.resultsTitle}</h2>
                  <p className="mt-1 text-sm text-[#64748B]">{labels.opsSalesUnavailable}</p>
                  <p className="mt-2 text-sm text-[#64748B]">{labels.opsCommissionUnavailable}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales`}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#7950DF] px-3 text-sm font-semibold text-white"
                    >
                      {labels.resultsOpenSales}
                    </Link>
                    <Link
                      href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing`}
                      className="inline-flex min-h-10 items-center rounded-xl border border-[#E0E3EB] px-3 text-sm font-medium text-[#172033]"
                    >
                      {labels.resultsOpenMarketing}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-[#64748B]">{labels.resultsNoDemoChart}</p>
          </section>
        ) : null}
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_dashboard" />
    </div>
  );
}
