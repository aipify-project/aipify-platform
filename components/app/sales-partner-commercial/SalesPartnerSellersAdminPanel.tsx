"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE } from "@/lib/sales-partner-commercial-product/constants";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount: number | null;
  programId: string | null;
};

/**
 * Owner/admin seller capacity surface for tenant_commercial programs.
 * Zero sellers is a valid empty state with invite CTA — never an endless spinner.
 * Invite POST remains fail-closed until Core invitation writer + transport are authorized.
 */
export function SalesPartnerSellersAdminPanel({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount,
}: Props) {
  const active = typeof activeSellerCount === "number" ? activeSellerCount : 0;
  const max = typeof maxActiveSellers === "number" ? maxActiveSellers : null;
  const available = max == null ? null : Math.max(0, max - active);

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          <Link href={SALES_PARTNER_COMMERCIAL_SURFACE_BASE} className="underline">
            {labels.opsDashboardTitle}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.sellersTitle}
        </h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellersSubtitle}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <AipifyStatusBadge
            kind={licenseActive ? (active > 0 ? "completed" : "waiting") : "needs_attention"}
            label={
              !licenseActive
                ? labels.licenseUnavailable
                : active > 0
                  ? labels.sellersStatusActive
                  : labels.sellersStatusEmpty
            }
          />
          {licenseLevelKey ? (
            <span className="text-sm text-[color:var(--aipify-text-muted)]">
              {labels.opsPlanLabel}: {licenseLevelKey}
            </span>
          ) : null}
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersActiveLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{active}</p>
        </div>
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCapacityLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {max == null ? "—" : max}
          </p>
        </div>
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.sellersAvailableLabel}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {available == null ? "—" : available}
          </p>
        </div>
      </section>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.opsAwaitingFulfillment}
        </p>
      ) : active === 0 ? (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-3">
          <p className="text-sm font-semibold">{labels.sellersEmptyTitle}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersEmptyBody}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersInviteBlocked}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled
              className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white opacity-50"
              title={labels.sellersInviteBlocked}
              aria-disabled="true"
            >
              {labels.sellersInviteCta}
            </button>
            <Link
              href={SALES_PARTNER_COMMERCIAL_ONBOARDING_ROUTE}
              className="inline-flex items-center text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
            >
              {labels.ctaOnboarding}
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-3">
          <p className="text-sm font-semibold">{labels.sellersListTitle}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.opsItemsReady.replace("{count}", String(active))}
          </p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellersInviteBlocked}</p>
          <button
            type="button"
            disabled
            className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white opacity-50"
            title={labels.sellersInviteBlocked}
            aria-disabled="true"
          >
            {labels.sellersInviteCta}
          </button>
        </div>
      )}

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCoreSourceNote}</p>
      <ProductOfAipifyFooter module="sales_partner" contentKey="sellers_admin" />
    </div>
  );
}
