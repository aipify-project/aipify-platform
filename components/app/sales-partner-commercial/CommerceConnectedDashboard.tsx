"use client";

/**
 * Connected integration dashboard shell (Phase B).
 * KPIs use verified zeros until live Core reads exist — never dashes.
 */

import { History, Package, Receipt, RefreshCw, Settings2 } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  emptyCicConnectionKpis,
  type CicConnectionPublicView,
  cicStatusToAipifyKind,
} from "@/lib/commerce-integration-center";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  connection: CicConnectionPublicView | null;
};

export function CommerceConnectedDashboard({ labels, connection }: Props) {
  const kpis = emptyCicConnectionKpis();
  if (!connection) {
    return (
      <section className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-6">
        <p className="text-sm font-medium">{labels.cicDashboardEmptyTitle}</p>
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.cicDashboardEmptyBody}
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">{connection.externalAccountLabel}</h3>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {connection.domain ?? labels.cicDashboardDomainUnavailable}
          </p>
        </div>
        <AipifyStatusBadge
          kind={cicStatusToAipifyKind(connection.status)}
          label={labels.cicStatusNotConnected}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: labels.cicDashboardKpiImported,
            value: kpis.importedProducts,
            icon: Package,
          },
          {
            label: labels.cicDashboardKpiActive,
            value: kpis.activeSalesProducts,
            icon: Package,
          },
          {
            label: labels.cicDashboardKpiSales,
            value: kpis.registeredSales,
            icon: Receipt,
          },
          {
            label: labels.cicDashboardKpiPending,
            value: kpis.pendingApproval,
            icon: History,
          },
        ].map((row) => (
          <div
            key={row.label}
            className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3"
          >
            <div className="flex items-center gap-2 text-sm text-[color:var(--aipify-text-secondary)]">
              <row.icon className="h-4 w-4" aria-hidden />
              {row.label}
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{row.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled
          title={labels.cicConnectUnavailable}
          className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-companion-purple)]/40 px-3 text-sm font-medium text-[color:var(--aipify-companion-purple)] opacity-70 disabled:cursor-not-allowed"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          {labels.cicCtaSync}
        </button>
        <button
          type="button"
          disabled
          title={labels.cicConnectUnavailable}
          className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium opacity-70 disabled:cursor-not-allowed"
        >
          <History className="h-4 w-4" aria-hidden />
          {labels.cicCtaEventLog}
        </button>
        <button
          type="button"
          disabled
          title={labels.cicConnectUnavailable}
          className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-sm font-medium opacity-70 disabled:cursor-not-allowed"
        >
          <Settings2 className="h-4 w-4" aria-hidden />
          {labels.cicCtaManage}
        </button>
      </div>
    </section>
  );
}
