"use client";

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import { renewalPresentation } from "@/lib/commercial-packages/portfolio-presentation";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import { formatDate } from "@/lib/i18n/format-date";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type CommerceInvoiceRow = {
  id: string;
  number: string | null;
  status: string;
  currency: string | null;
  amount: number | null;
  issuedAt: string | null;
  pdfUrl: string | null;
  documentKind?: "pdf" | "hosted" | "receipt" | null;
  invoiceDocumentUrl?: string | null;
};

type CommerceInvoicesResponse = {
  available?: boolean;
  source?: string;
  invoices?: CommerceInvoiceRow[];
  blocker?: string | null;
  nextBillingDate?: string | null;
  subscriptionStatus?: string | null;
  stripeCustomerBound?: boolean;
  tenantResolved?: boolean;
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
  renewalUnknown: string;
  noActiveSubscriptions: string;
  exploreStore: string;
  invoicesEmpty: string;
  issued: string;
  amount: string;
  status: string;
  openInvoice: string;
  downloadPdf: string;
  openReceipt: string;
  stripeBound: string;
  stripeUnbound: string;
  statusPaid: string;
  statusOpen: string;
  statusDraft: string;
  statusVoid: string;
  statusUncollectible: string;
  statusUnknown: string;
};

type CommerceInvoicesPanelProps = {
  labels: CommerceInvoicesPanelLabels;
  locale: string;
  licenseStatus?: string | null;
  planName?: string | null;
  /** When commerce has rows, parent can suppress a second empty enterprise panel. */
  onInvoicePresenceChange?: (hasInvoices: boolean) => void;
};

function invoiceStatusLabel(status: string, labels: CommerceInvoicesPanelLabels): string {
  switch (status.trim().toLowerCase()) {
    case "paid":
      return labels.statusPaid;
    case "open":
    case "unpaid":
      return labels.statusOpen;
    case "draft":
      return labels.statusDraft;
    case "void":
      return labels.statusVoid;
    case "uncollectible":
      return labels.statusUncollectible;
    default:
      return labels.statusUnknown;
  }
}

export function CommerceInvoicesPanel({
  labels,
  locale,
  licenseStatus = null,
  planName = null,
  onInvoicePresenceChange,
}: CommerceInvoicesPanelProps) {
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
        onInvoicePresenceChange?.(false);
        return;
      }
      const next = (await res.json()) as CommerceInvoicesResponse;
      setPayload(next);
      const rows = Array.isArray(next.invoices) ? next.invoices : [];
      onInvoicePresenceChange?.(rows.length > 0);
    } catch {
      setPayload(null);
      setLoadError(true);
      onInvoicePresenceChange?.(false);
    } finally {
      setLoading(false);
    }
  }, [onInvoicePresenceChange]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <p className="text-sm text-[var(--app-text-muted)]">{labels.loading}</p>;
  }

  if (loadError || !payload || payload.blocker === "tenant_unresolved" || payload.blocker === "stripe_read_failed") {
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
  const renewalKind = renewalPresentation({
    statusKey: payload.subscriptionStatus ?? null,
    licenseStatus,
    renewalDate: payload.nextBillingDate ?? null,
    planName,
  });
  const readConfirmed =
    payload.blocker !== "tenant_unresolved" && payload.blocker !== "stripe_read_failed";
  const verifiedNoSubscription =
    readConfirmed &&
    invoices.length === 0 &&
    !payload.nextBillingDate &&
    !payload.subscriptionStatus &&
    renewalKind !== "lifetime";
  const renewalLabel =
    renewalKind === "date" && nextBilling
      ? nextBilling
      : renewalKind === "lifetime"
        ? labels.noRenewal
        : labels.renewalUnknown;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-[var(--app-text)]">{labels.title}</h3>
        <p className="mt-1 text-sm text-[var(--app-text-muted)]">{labels.subtitle}</p>
      </div>

      {verifiedNoSubscription ? (
        <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
          <p className="text-sm text-[var(--app-text)]">{labels.noActiveSubscriptions}</p>
          <Link
            href={CUSTOMER_CATALOG_ROUTE}
            className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-[var(--app-border)] px-4 text-sm font-medium text-[var(--app-text)]"
          >
            {labels.exploreStore}
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-muted)]">
            {labels.nextRenewal}
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--app-text)]">
            {renewalLabel}
          </p>
          <p className="mt-2 text-sm text-[var(--app-text-muted)]">
            {payload.stripeCustomerBound ? labels.stripeBound : labels.stripeUnbound}
          </p>
        </section>
      )}

      {invoices.length === 0 ? (
        <p className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-5 text-sm text-[var(--app-text-muted)]">
          {labels.invoicesEmpty}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--app-border)]">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="h-10 border-b border-[var(--app-border)] bg-[var(--app-soft-surface)] text-left text-xs font-semibold uppercase tracking-wide text-[var(--app-text-muted)]">
                <th className="px-4 py-2 font-semibold">{labels.title}</th>
                <th className="px-4 py-2 font-semibold">{labels.issued}</th>
                <th className="px-4 py-2 text-right font-semibold">{labels.amount}</th>
                <th className="px-4 py-2 font-semibold">{labels.status}</th>
                <th className="px-4 py-2 font-semibold">
                  <span className="sr-only">{labels.openInvoice}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => {
                const amount = formatAppMoney(invoice.amount, invoice.currency, locale);
                return (
                  <tr
                    key={invoice.id}
                    className="h-14 border-b border-[var(--app-border)] last:border-b-0"
                  >
                    <td className="px-4 py-3 font-medium text-[var(--app-text)]">
                      {invoice.number ?? invoice.id}
                    </td>
                    <td className="px-4 py-3 text-[var(--app-text-muted)]">
                      {invoice.issuedAt ? formatDate(invoice.issuedAt, locale) : labels.statusUnknown}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-[var(--app-text)]">
                      {amount ?? labels.statusUnknown}
                    </td>
                    <td className="px-4 py-3 text-[var(--app-text)]">
                      {invoiceStatusLabel(invoice.status, labels)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {invoice.pdfUrl ? (
                          <a
                            href={invoice.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-sm font-semibold text-white"
                          >
                            {invoice.documentKind === "receipt"
                              ? labels.openReceipt
                              : invoice.documentKind === "hosted"
                                ? labels.openInvoice
                                : labels.downloadPdf}
                          </a>
                        ) : null}
                        {invoice.invoiceDocumentUrl ? (
                          <a
                            href={invoice.invoiceDocumentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3.5 py-2 text-sm font-semibold text-[var(--app-text)]"
                          >
                            {labels.downloadPdf}
                          </a>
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
    </div>
  );
}
