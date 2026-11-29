"use client";

import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialSurfaceId } from "@/lib/sales-partner-commercial-product/commercial-surfaces";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type Props = {
  labels: SalesPartnerCommercialLabels;
  surfaceId: SalesPartnerCommercialSurfaceId;
  licenseActive: boolean;
  /** When Core has rows, pass a short count; never invent. */
  itemCount?: number | null;
  emptyActionHref?: string | null;
};

/**
 * Thin commercial surface for tenant-owned Sales Partner.
 * Core is authoritative — empty states explain next step without fake data.
 */
export function SalesPartnerCommercialSurfacePanel({
  labels,
  surfaceId,
  licenseActive,
  itemCount = null,
  emptyActionHref = null,
}: Props) {
  const title = labels.opsSurfaces[surfaceId] ?? surfaceId;
  const body = labels.opsSurfaceBodies[surfaceId] ?? "";
  const hasItems = typeof itemCount === "number" && itemCount > 0;

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          <Link href={SALES_PARTNER_COMMERCIAL_SURFACE_BASE} className="underline">
            {labels.opsDashboardTitle}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">{body}</p>
        <AipifyStatusBadge
          kind={licenseActive ? (hasItems ? "completed" : "waiting") : "needs_attention"}
          label={
            !licenseActive
              ? labels.licenseUnavailable
              : hasItems
                ? labels.statusAvailable
                : labels.opsEmptyWaitingCore
          }
        />
      </header>

      {!licenseActive ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.opsAwaitingFulfillment}
        </p>
      ) : hasItems ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {labels.opsItemsReady.replace("{count}", String(itemCount))}
        </p>
      ) : (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-3">
          <p className="text-sm font-semibold">{labels.opsEmptyTitle}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsEmptyBody}</p>
          {emptyActionHref ? (
            <Link
              href={emptyActionHref}
              className="inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] underline"
            >
              {labels.opsEmptyAction}
            </Link>
          ) : null}
        </div>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey={surfaceId} />
    </div>
  );
}
