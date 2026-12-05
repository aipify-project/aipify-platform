"use client";

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type SaasInvoiceRow = {
  id: string;
  number: string | null;
  status: string;
  currency: string | null;
  amountMajor: number | null;
  issuedAt: string | null;
  organizationId: string | null;
  customerName?: string | null;
  customerNumber?: string | null;
  documentUrl: string | null;
  documentKind: "pdf" | "hosted" | "receipt" | null;
  documentSource?: "core_payment_event" | "stripe_hosted";
  documentUnavailableReason?: "stripe_document_not_retrieved" | null;
};

export type PlatformSaasInvoicesSectionLabels = {
  title: string;
  subtitle: string;
  loading: string;
  loadError: string;
  retry: string;
  empty: string;
  invoiceNumber: string;
  customer: string;
  amount: string;
  status: string;
  issued: string;
  openDocument: string;
  downloadPdf: string;
  unavailable: string;
  statusPaid: string;
  documentPending: string;
};

type PlatformSaasInvoicesSectionProps = {
  labels: PlatformSaasInvoicesSectionLabels;
  locale: string;
};

function customerDisplay(row: SaasInvoiceRow, unavailable: string): string {
  if (row.customerName && row.customerNumber) {
    return `${row.customerName} (${row.customerNumber})`;
  }
  if (row.customerName) return row.customerName;
  if (row.customerNumber) return row.customerNumber;
  return unavailable;
}

export function PlatformSaasInvoicesSection({
  labels,
  locale,
}: PlatformSaasInvoicesSectionProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [rows, setRows] = useState<SaasInvoiceRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/platform/billing/saas-invoices");
      if (!res.ok) {
        setRows([]);
        setLoadError(true);
        return;
      }
      const payload = (await res.json()) as { rows?: SaasInvoiceRow[] };
      setRows(Array.isArray(payload.rows) ? payload.rows : []);
    } catch {
      setRows([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="mb-8 space-y-3" data-area="saas-invoices">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{labels.title}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{labels.subtitle}</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">{labels.loading}</p>
      ) : loadError ? (
        <div className="space-y-2">
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {labels.loadError}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium"
          >
            {labels.retry}
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-slate-200 px-4 py-4 text-sm text-slate-500 dark:border-slate-700">
          {labels.empty}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-900/50">
              <tr>
                <th className="px-4 py-2.5 font-medium">{labels.invoiceNumber}</th>
                <th className="px-4 py-2.5 font-medium">{labels.customer}</th>
                <th className="px-4 py-2.5 font-medium">{labels.amount}</th>
                <th className="px-4 py-2.5 font-medium">{labels.status}</th>
                <th className="px-4 py-2.5 font-medium">{labels.issued}</th>
                <th className="px-4 py-2.5 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 font-mono text-xs font-medium">
                    {row.number ?? row.id}
                  </td>
                  <td className="px-4 py-2.5">
                    {row.organizationId ? (
                      <Link
                        href={`/platform/customers/${row.organizationId}`}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {customerDisplay(row, labels.unavailable)}
                      </Link>
                    ) : (
                      labels.unavailable
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-semibold tabular-nums">
                    {formatAppMoney(row.amountMajor, row.currency, locale) ?? labels.unavailable}
                  </td>
                  <td className="px-4 py-2.5">
                    {row.status === "paid" ? labels.statusPaid : row.status}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                    {row.issuedAt
                      ? formatPlatformDateTimeShort(row.issuedAt, {
                          locale,
                          emptyFallback: labels.unavailable,
                          invalidFallback: labels.unavailable,
                        })
                      : labels.unavailable}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {row.documentUrl ? (
                      <a
                        href={row.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium underline-offset-2 hover:underline"
                      >
                        {row.documentKind === "receipt" || row.documentKind === "hosted"
                          ? labels.openDocument
                          : labels.downloadPdf}
                      </a>
                    ) : (
                      <span className="text-xs text-slate-500">{labels.documentPending}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
