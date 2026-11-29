"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { listAdminCommercialSurfaces } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  licenseActive: boolean;
  licenseLevelKey: string | null;
  maxActiveSellers: number | null;
  activeSellerCount?: number | null;
  organizationId: string | null;
};

export function SalesPartnerCommercialDashboard({
  labels,
  licenseActive,
  licenseLevelKey,
  maxActiveSellers,
  activeSellerCount = null,
}: Props) {
  const surfaces = listAdminCommercialSurfaces().filter((s) => s.id !== "overview");
  const active = typeof activeSellerCount === "number" ? activeSellerCount : null;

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
          {typeof maxActiveSellers === "number" ? (
            <span className="text-sm text-[color:var(--aipify-text-muted)]">
              {labels.opsCapacityLabel}:{" "}
              {active != null ? `${active}/` : ""}
              {maxActiveSellers} {labels.seatsLabel}
            </span>
          ) : null}
        </div>
      </header>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.opsAwaitingFulfillment}
        </p>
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
