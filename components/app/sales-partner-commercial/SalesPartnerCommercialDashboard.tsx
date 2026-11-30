"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import { buildSeatCapacityDisplay } from "@/lib/sales-partner-commercial-product/capacity-display";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SalesPartnerRecruitmentOverviewCard } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentOverviewCard";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount?: number | null;
  pendingInvitationCount?: number | null;
  organizationId: string | null;
};

function KpiIcon({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]"
      aria-hidden
    >
      {children}
    </span>
  );
}

export function SalesPartnerCommercialDashboard({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount = null,
  pendingInvitationCount = null,
}: Props) {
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

  useEffect(() => {
    if (!licenseActive) {
      setCountsLoading(false);
      return;
    }
    let cancelled = false;
    setCountsLoading(true);
    (async () => {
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
        if (cancelled) return;
        if (!res.ok || !data?.ok || data.empty_verified === false) {
          setCountsUnavailable(true);
          return;
        }
        setActive(typeof data.counts?.active === "number" ? data.counts.active : 0);
        setPending(typeof data.counts?.invited === "number" ? data.counts.invited : 0);
        if (typeof data.max_active_sellers === "number") {
          setMax(data.max_active_sellers);
        }
        setCountsUnavailable(false);
      } catch {
        if (!cancelled) setCountsUnavailable(true);
      } finally {
        if (!cancelled) setCountsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive]);

  const capacity = buildSeatCapacityDisplay({
    maxActiveSellers: max,
    activeSellerCount: active,
  });
  const available = capacity.kind === "configured" ? capacity.remaining : null;

  const setup = [
    {
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=recruitment`,
      label: labels.overviewSetupRecruitment,
    },
    {
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sales?tab=rules`,
      label: labels.overviewSetupCommission,
    },
    {
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=tracking`,
      label: labels.overviewSetupStore,
    },
    {
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=materials`,
      label: labels.overviewSetupMaterials,
    },
  ];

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

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.opsDashboardTitle}
        </h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.opsDashboardSubtitle}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <AipifyStatusBadge
            kind={licenseActive ? "completed" : "needs_attention"}
            label={licenseActive ? labels.licenseActive : labels.licenseUnavailable}
          />
          {licenseLevelKey ? (
            <span className="text-sm text-[color:var(--aipify-text-muted)]">
              {labels.opsPlanLabel}: {licenseLevelKey}
            </span>
          ) : null}
        </div>
      </header>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.opsAwaitingFulfillment}
        </p>
      ) : (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <KpiIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </KpiIcon>
            <div>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersActiveLabel}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{kpiValue(active)}</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <KpiIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M9 21V9" />
              </svg>
            </KpiIcon>
            <div>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCapacityLabel}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{kpiValue(max)}</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <KpiIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </KpiIcon>
            <div>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersAvailableLabel}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{kpiValue(available)}</p>
            </div>
          </div>
          <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <KpiIcon>
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16v16H4z" />
                <path d="M4 8h16M8 4v16" />
              </svg>
            </KpiIcon>
            <div>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersPendingLabel}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{kpiValue(pending)}</p>
            </div>
          </div>
        </section>
      )}

      {licenseActive && countsUnavailable ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
          {labels.opsEmptyWaitingCore}{" "}
          <button
            type="button"
            className="font-medium text-[color:var(--aipify-companion-purple)] underline"
            onClick={() => window.location.reload()}
          >
            {labels.retry}
          </button>
        </p>
      ) : null}

      {licenseActive ? (
        <>
          <SalesPartnerRecruitmentOverviewCard labels={labels} />
          <section className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 space-y-3">
            <p className="text-sm font-semibold">{labels.opsNextActionsTitle}</p>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsSalesUnavailable}</p>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsCommissionUnavailable}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {setup.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers?tab=invitations`}
                className="inline-flex items-center gap-2 rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-medium text-white"
              >
                {labels.sellersInviteCta}
              </Link>
            </div>
          </section>
        </>
      ) : null}

      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_dashboard" />
    </div>
  );
}
