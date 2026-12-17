"use client";

/**
 * Read-only Provisjonspriser presentation — one section per product.
 * Columns: Variant · Billing · Customer price ex VAT · Commission.
 * Historical rates collapsible. Never invents prices or applies legacy product rates.
 */

import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import type { CommissionProductSection } from "@/lib/product-catalog/commission-rates-presentation";

export type CommissionRatesPresentationLabels = {
  colVariant: string;
  colCustomerPrice: string;
  colCommission: string;
  colInterval: string;
  notConfigured: string;
  calculatedAtPayment: string;
  editProduct: string;
  /** Opens shared commission modal when onEditCommission is provided. */
  editCommission?: string;
  historicalTitle: string;
  emptyTitle: string;
  emptyBody: string;
  intervalMonth: string;
  intervalYear: string;
  intervalOneTime: string;
  fixedZero: string;
  percentOfNet: string;
  estimatedAmount: string;
  exVatNote: string;
  searchPlaceholder?: string;
  filterAllStatuses?: string;
  filterConfigured?: string;
  filterNeedsSetup?: string;
  statTotal?: string;
  statConfigured?: string;
  statNeedsSetup?: string;
  openProduct?: string;
};

function intervalLabel(
  interval: string,
  labels: CommissionRatesPresentationLabels,
): string {
  if (interval === "month") return labels.intervalMonth;
  if (interval === "year") return labels.intervalYear;
  if (interval === "one_time") return labels.intervalOneTime;
  return interval;
}

function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function commissionCell(
  row: CommissionProductSection["currentRows"][number],
  labels: CommissionRatesPresentationLabels,
  locale: string,
): string {
  if (row.status === "explicit_zero") {
    return labels.fixedZero.replace(
      "{amount}",
      formatMoney(0, row.currency, locale),
    );
  }
  if (row.status === "fixed" && row.amountMajor != null) {
    return formatMoney(row.amountMajor, row.currency, locale);
  }
  if (row.status === "percent" && row.ratePct != null) {
    const base = labels.percentOfNet.replace("{rate}", String(row.ratePct));
    if (row.estimatedAmountMajor != null) {
      return `${base} · ${labels.estimatedAmount.replace(
        "{amount}",
        formatMoney(row.estimatedAmountMajor, row.currency, locale),
      )}`;
    }
    return `${base} · ${labels.calculatedAtPayment}`;
  }
  return labels.notConfigured;
}

export function CommissionRatesPresentationPanel({
  sections,
  locale,
  labels,
  stats,
  onEditCommission,
}: {
  sections: CommissionProductSection[];
  locale: string;
  labels: CommissionRatesPresentationLabels;
  stats?: { totalProducts: number; configuredProducts: number; needsSetupProducts: number };
  onEditCommission?: (productKey: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "configured" | "needs_setup">("all");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sections.filter((section) => {
      const configured = section.currentRows.some((row) => row.status !== undefined && (
        row.status === "fixed" || row.status === "percent" || row.status === "explicit_zero"
      )) && section.currentRows.length > 0;
      const needsSetup = !configured;
      if (statusFilter === "configured" && needsSetup) return false;
      if (statusFilter === "needs_setup" && !needsSetup) return false;
      if (!q) return true;
      return (
        section.productTitle.toLowerCase().includes(q) ||
        section.currentRows.some((row) => row.variantLabel.toLowerCase().includes(q))
      );
    });
  }, [sections, query, statusFilter]);

  if (sections.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[color:var(--aipify-border)] bg-white p-5 sm:p-6">
        <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">{labels.emptyTitle}</p>
        <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyBody}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {stats ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label={labels.statTotal ?? "Products"} value={stats.totalProducts} />
          <StatCard
            label={labels.statConfigured ?? "Configured"}
            value={stats.configuredProducts}
          />
          <StatCard
            label={labels.statNeedsSetup ?? "Needs setup"}
            value={stats.needsSetupProducts}
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4 sm:flex-row sm:items-center sm:p-5">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.searchPlaceholder ?? "Search products"}
          className="min-h-10 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm sm:max-w-sm"
        />
        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as "all" | "configured" | "needs_setup")
          }
          className="min-h-10 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm"
        >
          <option value="all">{labels.filterAllStatuses ?? "All statuses"}</option>
          <option value="configured">{labels.filterConfigured ?? "Configured"}</option>
          <option value="needs_setup">{labels.filterNeedsSetup ?? "Needs setup"}</option>
        </select>
        <p className="text-xs text-[color:var(--aipify-text-secondary)] sm:ml-auto">{labels.exVatNote}</p>
      </div>
      {filtered.map((section) => (
        <article
          key={section.productKey}
          className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              onClick={() =>
                setExpanded((prev) => ({
                  ...prev,
                  [section.productKey]: !(prev[section.productKey] ?? true),
                }))
              }
            >
              {section.logoSrc ? (
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[color:var(--aipify-border)] bg-[#F7F6F3]">
                  <Image
                    src={section.logoSrc}
                    alt=""
                    fill
                    className="object-contain p-1"
                    sizes="40px"
                  />
                </span>
              ) : null}
              <span className="min-w-0">
                <Link
                  href={section.editHref}
                  onClick={(event) => event.stopPropagation()}
                  className="text-base font-semibold text-[color:var(--aipify-companion-purple)] underline-offset-2 hover:underline"
                >
                  {section.productTitle}
                </Link>
              </span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {onEditCommission ? (
                <button
                  type="button"
                  onClick={() => onEditCommission(section.productKey)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                  {labels.editCommission ?? labels.editProduct}
                </button>
              ) : (
                <Link
                  href={section.editHref}
                  className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                >
                  {labels.openProduct ?? labels.editProduct}
                </Link>
              )}
            </div>
          </div>

          {(expanded[section.productKey] ?? true) ? (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full table-fixed text-left text-sm">
                  <caption className="sr-only">{section.productTitle}</caption>
                  <colgroup>
                    <col className="w-[28%]" />
                    <col className="w-[18%]" />
                    <col className="w-[24%]" />
                    <col className="w-[30%]" />
                  </colgroup>
                  <thead className="text-xs font-semibold text-[color:var(--aipify-text-muted)]">
                    <tr>
                      <th className="px-3 py-2">{labels.colVariant}</th>
                      <th className="px-3 py-2">{labels.colInterval}</th>
                      <th className="px-3 py-2 text-right tabular-nums">{labels.colCustomerPrice}</th>
                      <th className="px-3 py-2 text-right tabular-nums">{labels.colCommission}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.currentRows.map((row) => (
                      <tr key={row.id} className="border-t border-[color:var(--aipify-border)]">
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-[color:var(--aipify-text-primary)]">
                            {row.variantLabel}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-[color:var(--aipify-text-secondary)]">
                          {intervalLabel(row.billingInterval, labels)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[color:var(--aipify-text-primary)]">
                          {row.customerPriceKnown && row.customerPriceMajor != null
                            ? formatMoney(
                                row.customerPriceMajor,
                                row.customerPriceCurrency || row.currency,
                                locale,
                              )
                            : labels.notConfigured}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-[color:var(--aipify-text-primary)]">
                          {commissionCell(row, labels, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {section.historicalRows.length > 0 ? (
                <details className="mt-3 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fafafa)] p-3 sm:p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                    {labels.historicalTitle} ({section.historicalRows.length})
                  </summary>
                  <ul className="mt-2 space-y-2 text-sm text-[color:var(--aipify-text-secondary)]">
                    {section.historicalRows.map((row) => (
                      <li key={row.id}>
                        {row.variantLabel} · {intervalLabel(row.billingInterval, labels)} ·{" "}
                        {commissionCell(row, labels, locale)}
                        {row.effectiveFrom ? ` · ${row.effectiveFrom}` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : null}
        </article>
      ))}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 shadow-sm sm:px-5">
      <p className="text-xs font-semibold tracking-wide text-[color:var(--aipify-text-muted)]">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--aipify-text-primary)]">
        {value}
      </p>
    </div>
  );
}
