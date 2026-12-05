"use client";

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type SalesRow = {
  providerEventId: string;
  organizationId: string | null;
  customerName?: string | null;
  customerNumber?: string | null;
  amountMajor: number | null;
  currency: string | null;
  paidAt: string;
  productKey: string | null;
  productLabel?: string | null;
  paymentStatus: string;
  provider: string;
  invoiceRef: string | null;
  invoiceHref?: string | null;
  customerHref?: string | null;
};

type SalesResponse = {
  total?: number;
  grossByCurrency?: Record<string, number>;
  rows?: SalesRow[];
  refreshedAt?: string;
};

export type PlatformSalesPanelLabels = {
  title: string;
  subtitle: string;
  loading: string;
  loadError: string;
  retry: string;
  empty: string;
  searchPlaceholder: string;
  exportCsv: string;
  paidAt: string;
  customer: string;
  product: string;
  reference: string;
  amount: string;
  status: string;
  provider: string;
  detail: string;
  totalMatching: string;
  lastRefreshed: string;
  unavailable: string;
  statusPaid: string;
  providerStripe: string;
  openInvoice: string;
  technicalRef: string;
};

type PlatformSalesPanelProps = {
  labels: PlatformSalesPanelLabels;
  locale: string;
};

function customerDisplay(row: SalesRow, unavailable: string): string {
  if (row.customerName && row.customerNumber) {
    return `${row.customerName} (${row.customerNumber})`;
  }
  if (row.customerName) return row.customerName;
  if (row.customerNumber) return row.customerNumber;
  return unavailable;
}

function statusLabel(status: string, labels: PlatformSalesPanelLabels): string {
  if (status === "paid") return labels.statusPaid;
  return status;
}

function providerLabel(provider: string, labels: PlatformSalesPanelLabels): string {
  if (provider === "stripe") return labels.providerStripe;
  return provider;
}

export function PlatformSalesPanel({ labels, locale }: PlatformSalesPanelProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");
  const [payload, setPayload] = useState<SalesResponse | null>(null);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    setLoadError(false);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      params.set("limit", "50");
      const res = await fetch(`/api/platform/billing/sales?${params.toString()}`);
      if (!res.ok) {
        setPayload(null);
        setLoadError(true);
        return;
      }
      setPayload((await res.json()) as SalesResponse);
    } catch {
      setPayload(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load]);

  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  const gross = payload?.grossByCurrency ?? {};
  const grossParts = Object.entries(gross).map(([currency, amount]) => {
    const formatted = formatAppMoney(amount, currency, locale);
    return formatted ?? `${amount} ${currency}`;
  });

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{labels.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">{labels.subtitle}</p>
        {payload?.refreshedAt ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {labels.lastRefreshed}:{" "}
            {formatPlatformDateTimeShort(payload.refreshedAt, {
              locale,
              emptyFallback: labels.unavailable,
              invalidFallback: labels.unavailable,
            })}
          </p>
        ) : null}
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[16rem] flex-1 text-sm">
          <span className="mb-1 block text-slate-600 dark:text-slate-300">{labels.searchPlaceholder}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void load(query);
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            placeholder={labels.searchPlaceholder}
          />
        </label>
        <button
          type="button"
          onClick={() => void load(query)}
          className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {labels.retry}
        </button>
        <a
          href={`/api/platform/billing/sales?format=csv${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900"
        >
          {labels.exportCsv}
        </a>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">{labels.loading}</p>
      ) : loadError ? (
        <div className="space-y-3">
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {labels.loadError}
          </p>
          <button
            type="button"
            onClick={() => void load(query)}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium"
          >
            {labels.retry}
          </button>
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {labels.totalMatching}: {payload?.total ?? 0}
            {grossParts.length > 0 ? ` · ${grossParts.join(" · ")}` : ""}
          </p>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-slate-200 px-4 py-5 text-sm text-slate-500 dark:border-slate-700">
              {labels.empty}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">{labels.paidAt}</th>
                    <th className="px-3 py-2 font-medium">{labels.customer}</th>
                    <th className="px-3 py-2 font-medium">{labels.product}</th>
                    <th className="px-3 py-2 font-medium">{labels.reference}</th>
                    <th className="px-3 py-2 font-medium">{labels.amount}</th>
                    <th className="px-3 py-2 font-medium">{labels.status}</th>
                    <th className="px-3 py-2 font-medium">{labels.provider}</th>
                    <th className="px-3 py-2 font-medium">{labels.detail}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {rows.map((row) => {
                    const amountText =
                      formatAppMoney(row.amountMajor, row.currency, locale) ?? labels.unavailable;
                    return (
                      <tr key={row.providerEventId}>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-700 dark:text-slate-200">
                          {formatPlatformDateTimeShort(row.paidAt, {
                            locale,
                            emptyFallback: labels.unavailable,
                            invalidFallback: labels.unavailable,
                          })}
                        </td>
                        <td className="px-3 py-2.5">
                          {row.customerHref ? (
                            <Link
                              href={row.customerHref}
                              className="font-medium text-slate-900 underline-offset-2 hover:underline dark:text-slate-100"
                            >
                              {customerDisplay(row, labels.unavailable)}
                            </Link>
                          ) : (
                            customerDisplay(row, labels.unavailable)
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700 dark:text-slate-200">
                          {row.productLabel ?? row.productKey ?? labels.unavailable}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="space-y-0.5">
                            <div className="font-mono text-xs text-slate-600 dark:text-slate-300">
                              {row.invoiceRef ?? row.providerEventId}
                            </div>
                            {row.invoiceRef ? (
                              <div className="font-mono text-[11px] text-slate-400">
                                {labels.technicalRef}: {row.providerEventId}
                              </div>
                            ) : null}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums">
                          {amountText}
                        </td>
                        <td className="px-3 py-2.5">{statusLabel(row.paymentStatus, labels)}</td>
                        <td className="px-3 py-2.5">{providerLabel(row.provider, labels)}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col gap-1">
                            {row.customerHref ? (
                              <Link
                                href={row.customerHref}
                                className="text-xs font-medium underline-offset-2 hover:underline"
                              >
                                {labels.detail}
                              </Link>
                            ) : null}
                            {row.invoiceHref ? (
                              <Link
                                href={row.invoiceHref}
                                className="text-xs font-medium underline-offset-2 hover:underline"
                              >
                                {labels.openInvoice}
                              </Link>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
