"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  SALES_PARTNER_COMMERCIAL_SURFACE_BASE,
  listAdminCommercialSurfaces,
} from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import { SALES_PARTNER_PRODUCT_ADMIN_ROUTE } from "@/lib/sales-partner-commercial-product/product-admin";
import { SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE } from "@/lib/sales-partner-commercial-product/constants";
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
  const surfaces = listAdminCommercialSurfaces().filter(
    (s) => s.id !== "overview" && s.id !== "customers",
  );
  const active = typeof activeSellerCount === "number" ? activeSellerCount : null;
  const pending = typeof pendingInvitationCount === "number" ? pendingInvitationCount : null;
  const max = typeof maxActiveSellers === "number" ? maxActiveSellers : null;
  const available = max != null && active != null ? Math.max(0, max - active) : null;

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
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
            <Link
              href={SALES_PARTNER_COMMERCIAL_BRANDING_ROUTE}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
            >
              {labels.ctaViewBranding}
            </Link>
            <Link
              href={SALES_PARTNER_PRODUCT_ADMIN_ROUTE}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
            >
              {labels.productsCreateCta}
            </Link>
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/sellers`}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
            >
              {labels.sellersInviteCta}
            </Link>
            <Link
              href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/materials`}
              className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-medium text-[color:var(--aipify-companion-purple)]"
            >
              {labels.ctaViewMaterials}
            </Link>
          </div>
        </section>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {surfaces.map((surface) => {
          const title = labels.opsSurfaces[surface.id] ?? surface.id;
          const body = labels.opsSurfaceBodies[surface.id] ?? "";
          return (
            <Link
              key={surface.id}
              href={surface.href}
              className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 transition hover:border-[color:var(--aipify-companion-purple)]"
            >
              <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{title}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
              <span className="mt-3 inline-block text-sm font-medium text-[color:var(--aipify-companion-purple)]">
                {labels.opsOpen}
              </span>
            </Link>
          );
        })}
      </section>

      <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.opsCoreSourceNote}</p>
      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_dashboard" />
    </div>
  );
}
