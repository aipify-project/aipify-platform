"use client";

import Link from "next/link";
import { FileText, Receipt } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";
import type { PlatformFinanceInvoiceRegisterPayload } from "@/lib/platform-portal/finance-metrics-contract";

export type PlatformFinanceInvoiceRegisterLabels = {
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
  paymentStatus: string;
  recordClass: string;
  stripeReference: string;
  openCustomer: string;
  unavailable: string;
  statusPaid: string;
  classVerifiedCash: string;
  classPlaceholder: string;
  classEntitlement: string;
  classOther: string;
  verifiedCashHint: string;
  receiptLink: string;
};

type PlatformFinanceInvoiceRegisterPanelProps = {
  labels: PlatformFinanceInvoiceRegisterLabels;
  locale: string;
};

function classLabel(
  recordClass: string,
  labels: PlatformFinanceInvoiceRegisterLabels,
): string {
  switch (recordClass) {
    case "verified_stripe_cash":
      return labels.classVerifiedCash;
    case "manual_lifetime_placeholder":
      return labels.classPlaceholder;
    case "entitlement_document":
      return labels.classEntitlement;
    default:
      return labels.classOther;
  }
}

export function PlatformFinanceInvoiceRegisterPanel({
  labels,
  locale,
}: PlatformFinanceInvoiceRegisterPanelProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [payload, setPayload] = useState<PlatformFinanceInvoiceRegisterPayload | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(
        "/api/platform/billing/finance-invoice-register?verifiedCashOnly=true",
      );
      if (!res.ok) {
        setPayload(null);
        setLoadError(true);
        return;
      }
      setPayload((await res.json()) as PlatformFinanceInvoiceRegisterPayload);
    } catch {
      setPayload(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = payload?.state === "value" ? payload.rows : [];

  return (
    <section className="mb-8 space-y-3" data-area="finance-invoice-register">
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: "#F0EAFE" }}
          aria-hidden
        >
          <Receipt className="h-5 w-5 text-[#7C3AED]" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {labels.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{labels.subtitle}</p>
          <p className="mt-1 text-xs text-slate-500">{labels.verifiedCashHint}</p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">{labels.loading}</p>
      ) : loadError || !payload || payload.state !== "value" ? (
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
                <th className="px-4 py-2.5 font-medium">{labels.paymentStatus}</th>
                <th className="px-4 py-2.5 font-medium">{labels.recordClass}</th>
                <th className="px-4 py-2.5 font-medium">{labels.issued}</th>
                <th className="px-4 py-2.5 font-medium">{labels.stripeReference}</th>
                <th className="px-4 py-2.5 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row) => {
                const money =
                  row.amountMajor != null && row.currency
                    ? formatAppMoney(row.amountMajor, row.currency, locale)
                    : labels.unavailable;
                const statusLabel =
                  row.status === "paid" ? labels.statusPaid : row.status ?? labels.unavailable;
                const invoiceRef =
                  row.stripeInvoiceId || row.documentNumber || labels.unavailable;
                const documentHref =
                  row.stripeInvoiceId != null
                    ? `/api/platform/billing/saas-invoices/${encodeURIComponent(row.stripeInvoiceId)}/document?kind=receipt`
                    : null;

                return (
                  <tr key={row.rowId} className="bg-white dark:bg-slate-950/40">
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-[#7C3AED]" aria-hidden />
                        {invoiceRef}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.organizationId ? (
                        <Link
                          href={`/platform/customers/${row.organizationId}?tab=subscription`}
                          className="font-medium text-violet-700 hover:text-violet-800"
                        >
                          {labels.openCustomer}
                        </Link>
                      ) : (
                        labels.unavailable
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{money}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                        {statusLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {classLabel(String(row.recordClass), labels)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {row.issuedAt
                        ? formatPlatformDateTimeShort(row.issuedAt, {
                            locale,
                            emptyFallback: labels.unavailable,
                            invalidFallback: labels.unavailable,
                          })
                        : labels.unavailable}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {row.providerEventId ?? labels.unavailable}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {documentHref ? (
                        <a
                          href={documentHref}
                          className="text-xs font-semibold text-violet-700 hover:text-violet-800"
                        >
                          {labels.receiptLink}
                        </a>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
