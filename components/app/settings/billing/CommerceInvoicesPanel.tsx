"use client";

import { formatDate } from "@/lib/i18n/format-date";
import { useCallback, useEffect, useState } from "react";

type CommerceInvoiceRow = {
  id: string;
  number: string | null;
  status: string;
  currency: string | null;
  amount: number | null;
  issuedAt: string | null;
  pdfUrl: string | null;
};

type CommerceInvoicesResponse = {
  available?: boolean;
  source?: string;
  invoices?: CommerceInvoiceRow[];
  blocker?: string | null;
  nextBillingDate?: string | null;
  subscriptionStatus?: string | null;
  stripeCustomerBound?: boolean;
};

export type CommerceInvoicesPanelLabels = {
  title: string;
  subtitle: string;
  loading: string;
  loadError: string;
  retry: string;
  empty: string;
  nextRenewal: string;
  noRenewal: string;
  issued: string;
  amount: string;
  status: string;
  openInvoice: string;
  downloadPdf: string;
  stripeBound: string;
  stripeUnbound: string;
};

type CommerceInvoicesPanelProps = {
  labels: CommerceInvoicesPanelLabels;
  locale: string;
};

function money(amount: number | null, currency: string | null, locale: string): string {
  if (amount == null || !currency) return "—";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount);
  } catch {
    return `${amount} ${currency.toUpperCase()}`;
  }
}

export function CommerceInvoicesPanel({ labels, locale }: CommerceInvoicesPanelProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [payload, setPayload] = useState<CommerceInvoicesResponse | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/app-commerce/invoices");
      if (!res.ok) {
        setPayload(null);
        setLoadError(true);
        return;
      }
      setPayload((await res.json()) as CommerceInvoicesResponse);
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

  if (loading) {
    return <p className="text-sm text-[var(--app-text-muted)]">{labels.loading}</p>;
  }

  if (loadError || !payload) {
    return (
      <div className="space-y-3">
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {labels.loadError}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-sm font-semibold text-white"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  const invoices = Array.isArray(payload.invoices) ? payload.invoices : [];
  const nextBilling = payload.nextBillingDate ? formatDate(payload.nextBillingDate, locale) : null;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-[var(--app-text)]">{labels.title}</h3>
        <p className="mt-1 text-sm text-[var(--app-text-muted)]">{labels.subtitle}</p>
      </div>

      <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-muted)]">
          {labels.nextRenewal}
        </p>
        <p className="mt-2 text-2xl font-semibold text-[var(--app-text)]">
          {nextBilling ?? labels.noRenewal}
        </p>
        <p className="mt-2 text-sm text-[var(--app-text-muted)]">
          {payload.stripeCustomerBound ? labels.stripeBound : labels.stripeUnbound}
        </p>
      </section>

      {invoices.length === 0 ? (
        <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-5 text-sm text-[var(--app-text-muted)]">
          {labels.empty}
          {payload.blocker ? ` (${payload.blocker})` : ""}
        </p>
      ) : (
        <ul className="grid gap-3">
          {invoices.map((invoice) => (
            <li
              key={invoice.id}
              className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-base font-semibold text-[var(--app-text)]">
                    {invoice.number ?? invoice.id}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight text-[var(--app-text)]">
                    {money(invoice.amount, invoice.currency, locale)}
                  </p>
                  <p className="text-sm text-[var(--app-text-muted)]">
                    {labels.issued}:{" "}
                    {invoice.issuedAt ? formatDate(invoice.issuedAt, locale) : "—"}
                  </p>
                  <p className="text-sm text-[var(--app-text-muted)]">
                    {labels.status}: {invoice.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {invoice.pdfUrl ? (
                    <a
                      href={invoice.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-xl bg-[var(--app-primary)] px-4 py-2.5 text-sm font-semibold text-white"
                    >
                      {invoice.pdfUrl.includes("invoice_pdf") || invoice.pdfUrl.endsWith(".pdf")
                        ? labels.downloadPdf
                        : labels.openInvoice}
                    </a>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
