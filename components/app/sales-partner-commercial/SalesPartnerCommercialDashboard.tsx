"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount?: number | null;
  pendingInvitationCount?: number | null;
  organizationId: string | null;
};

export function SalesPartnerCommercialDashboard({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount = null,
  pendingInvitationCount = null,
}: Props) {
  const active = typeof activeSellerCount === "number" ? activeSellerCount : null;
  const pending = typeof pendingInvitationCount === "number" ? pendingInvitationCount : null;
  const max = typeof maxActiveSellers === "number" ? maxActiveSellers : null;
  const available = max != null && active != null ? Math.max(0, max - active) : null;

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
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=program`,
      label: labels.overviewSetupStore,
    },
    {
      href: `${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/marketing?tab=materials`,
      label: labels.overviewSetupMaterials,
    },
  ];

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
          <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersActiveLabel}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{active ?? "—"}</p>
          </div>
          <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCapacityLabel}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{max ?? "—"}</p>
          </div>
          <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersAvailableLabel}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{available ?? "—"}</p>
          </div>
          <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersPendingLabel}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{pending ?? "—"}</p>
          </div>
        </section>
      )}

      {licenseActive ? (
        <section className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 space-y-3">
          <p className="text-sm font-semibold">{labels.opsNextActionsTitle}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsSalesUnavailable}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsCommissionUnavailable}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            {setup.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers?tab=invitations`}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
            >
              {labels.sellersInviteCta}
            </Link>
          </div>
        </section>
      ) : null}

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCoreSourceNote}</p>
      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_dashboard" />
    </div>
  );
}
