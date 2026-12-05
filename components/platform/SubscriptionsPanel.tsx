"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AipifyBillingDocumentHeader, AipifyEmptyState } from "@/components/branding";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import {
  formatEconomyDate,
  formatEconomyMoney,
  moneyText,
  presentBillingCycle,
} from "@/lib/platform/economy-display";
import { createClient } from "@/lib/supabase/client";
import { getTrialDaysRemaining, isTrialActive } from "@/lib/platform/trial";
import type { SubscriptionRow } from "@/lib/platform/types";
import StatusBadge from "./StatusBadge";

type AgreementClass = "commercial" | "internal" | "lifetime";

type SubscriptionsPanelProps = {
  locale: string;
  labels: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    customer: string;
    customerNumber: string;
    plan: string;
    planType: string;
    status: string;
    trial: string;
    price: string;
    billingCycle: string;
    daysRemaining: string;
    nextBillingDate: string;
    provider: string;
    paymentStatus: string;
    statusLabels: Record<string, string>;
    planTypeLabels: Record<string, string>;
    providerLabels: Record<string, string>;
    paymentStatusLabels: Record<string, string>;
    pulseLabel: string;
    unavailable: string;
    notRegistered: string;
    lifetime: string;
    monthly: string;
    yearly: string;
    oneTime: string;
    filterAll?: string;
    filterCommercial?: string;
    filterInternal?: string;
    filterLifetime?: string;
    classInternal?: string;
    classLifetime?: string;
    classCommercial?: string;
    honestyNote?: string;
    salesLink?: string;
    noNextChargeLifetime?: string;
    productEntitlementsTitle?: string;
    productEntitlementsSubtitle?: string;
  };
};

function classifyAgreement(row: SubscriptionRow): AgreementClass {
  const plan = `${row.plan_name ?? ""} ${row.plan_type ?? ""} ${row.display_name ?? ""}`.toLowerCase();
  const cycle = (row.billing_cycle ?? "").toLowerCase();
  if (
    plan.includes("non-billable") ||
    plan.includes("non billable") ||
    plan.includes("internal")
  ) {
    return "internal";
  }
  if (cycle === "lifetime" || cycle === "one_time" || plan.includes("lifetime")) {
    return "lifetime";
  }
  return "commercial";
}

export default function SubscriptionsPanel({ locale, labels }: SubscriptionsPanelProps) {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<"all" | AgreementClass>("all");
  const [productSales, setProductSales] = useState<
    Array<{
      organizationId: string | null;
      customerName?: string | null;
      customerNumber?: string | null;
      productLabel?: string | null;
      productKey?: string | null;
      amountMajor: number | null;
      currency: string | null;
      paidAt: string;
      invoiceHref?: string | null;
      customerHref?: string | null;
    }>
  >([]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const supabase = createClient();
      const [{ data, error }, salesRes] = await Promise.all([
        supabase.rpc("list_platform_subscriptions"),
        fetch("/api/platform/billing/sales?limit=50"),
      ]);

      if (!cancelled) {
        setLoadError(Boolean(error));
        setRows(error || !data ? [] : (data as SubscriptionRow[]));
        if (salesRes.ok) {
          const payload = (await salesRes.json()) as { rows?: typeof productSales };
          setProductSales(Array.isArray(payload.rows) ? payload.rows : []);
        } else {
          setProductSales([]);
        }
        setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  const classified = useMemo(
    () => rows.map((row) => ({ row, kind: classifyAgreement(row) })),
    [rows],
  );

  const visible = useMemo(
    () =>
      filter === "all" ? classified : classified.filter((entry) => entry.kind === filter),
    [classified, filter],
  );

  const filterButtons: Array<{ id: "all" | AgreementClass; label: string }> = [
    { id: "all", label: labels.filterAll ?? "All" },
    { id: "commercial", label: labels.filterCommercial ?? labels.classCommercial ?? "Commercial" },
    { id: "internal", label: labels.filterInternal ?? labels.classInternal ?? "Internal" },
    { id: "lifetime", label: labels.filterLifetime ?? labels.classLifetime ?? labels.lifetime },
  ];

  return (
    <div className="space-y-5 lg:space-y-6">
      <AipifyBillingDocumentHeader
        title={labels.title}
        subtitle={labels.subtitle}
        pulseLabel={labels.pulseLabel}
      />

      <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        {labels.honestyNote ??
          "This list shows customer agreements from Core. Paid product checkouts (for example Sales Partner) appear under Sales and may exist as product entitlements without a separate agreement row here. Internal non-billable licenses are not commercial MRR."}{" "}
        <Link href="/platform/billing/sales" className="font-medium text-violet-700 underline-offset-2 hover:underline">
          {labels.salesLink ?? "Open Sales"}
        </Link>
      </p>

      <div className="flex flex-wrap gap-2">
        {filterButtons.map((button) => {
          const active = filter === button.id;
          return (
            <button
              key={button.id}
              type="button"
              onClick={() => setFilter(button.id)}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                active
                  ? "border-emerald-500 bg-white text-slate-900 ring-2 ring-emerald-500/30"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {button.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex min-h-[24vh] items-center justify-center">
          <AipifyLoader centered />
          <span className="sr-only">{labels.loading}</span>
        </div>
      ) : loadError ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-700">
          {labels.unavailable}
        </p>
      ) : visible.length === 0 ? (
        <AipifyEmptyState message={labels.empty} pulseLabel={labels.pulseLabel} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50/80">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.customerNumber}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.customer}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.plan}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.status}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.trial}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.nextBillingDate}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.provider}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    {labels.price}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visible.map(({ row, kind }) => {
                  const trialActive = isTrialActive(row.status, row.trial_ends_at);
                  const daysLeft = getTrialDaysRemaining(row.trial_ends_at);
                  const classLabel =
                    kind === "internal"
                      ? labels.classInternal ?? "Internal non-billable"
                      : kind === "lifetime"
                        ? labels.classLifetime ?? labels.lifetime
                        : labels.classCommercial ?? "Commercial";

                  return (
                    <tr key={row.id} className="hover:bg-gray-50/60">
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-sm">
                        {row.customer_number}
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          href={`/platform/customers/${row.customer_id}`}
                          className="text-sm font-semibold text-violet-600 hover:text-violet-700"
                        >
                          {row.display_name}
                        </Link>
                        <p className="mt-1 text-xs text-gray-500">
                          {labels.planTypeLabels[row.plan_type] ?? row.plan_type} · {classLabel}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {row.plan_name}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge
                          status={row.status}
                          label={labels.statusLabels[row.status] ?? row.status}
                        />
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {trialActive
                          ? `${labels.daysRemaining}: ${daysLeft ?? 0}`
                          : labels.notRegistered}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {kind === "lifetime" || kind === "internal"
                          ? labels.noNextChargeLifetime ?? labels.notRegistered
                          : formatEconomyDate(row.next_billing_date, locale) ??
                            labels.notRegistered}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {row.provider
                          ? labels.providerLabels[row.provider] ?? row.provider
                          : labels.notRegistered}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {moneyText(
                          formatEconomyMoney({
                            amount: row.price_amount,
                            currency: row.currency,
                            locale,
                            scale: "major",
                          }),
                          labels.unavailable,
                        )}{" "}
                        /{" "}
                        {kind === "lifetime"
                          ? labels.oneTime
                          : kind === "internal"
                            ? labels.classInternal ?? "Internal"
                            : presentBillingCycle(row.billing_cycle, labels)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {productSales.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {labels.productEntitlementsTitle ?? "Confirmed product purchases"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {labels.productEntitlementsSubtitle ??
                "Paid product checkouts from Sales. Shown for visibility — not invented as agreement rows above."}
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {productSales.map((sale) => (
              <li key={`${sale.paidAt}-${sale.productKey}-${sale.organizationId}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  {sale.customerHref ? (
                    <Link href={sale.customerHref} className="font-medium text-violet-700 hover:underline">
                      {sale.customerName && sale.customerNumber
                        ? `${sale.customerName} (${sale.customerNumber})`
                        : sale.customerName ?? sale.customerNumber ?? labels.unavailable}
                    </Link>
                  ) : (
                    <span className="font-medium">
                      {sale.customerName ?? sale.customerNumber ?? labels.unavailable}
                    </span>
                  )}
                  <p className="text-xs text-slate-500">
                    {sale.productLabel ?? sale.productKey ?? labels.unavailable}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">
                    {moneyText(
                      formatEconomyMoney({
                        amount: sale.amountMajor,
                        currency: sale.currency,
                        locale,
                        scale: "major",
                      }),
                      labels.unavailable,
                    )}
                  </p>
                  {sale.invoiceHref ? (
                    <Link href={sale.invoiceHref} className="text-xs text-violet-700 hover:underline">
                      {labels.salesLink ?? "Sales"}
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
