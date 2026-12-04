/**
 * Platform Kundefakturaer — Stripe SaaS invoice refs from Core payment_events.
 * Never invents invoices. Manual Lifetime / enterprise rows stay on list_platform_invoices.
 */

import { retrieveStripeHostedInvoiceById } from "@/lib/app-commerce/stripe-hosted-invoices";
import { extractCheckoutAmountMajor, isExcludedCommerceOrg } from "./daily-commerce-metrics";

export type PlatformSaasInvoiceRow = {
  id: string;
  number: string | null;
  status: string;
  currency: string | null;
  amountMajor: number | null;
  issuedAt: string | null;
  paidAt: string | null;
  organizationId: string | null;
  providerEventId: string | null;
  provider: "stripe";
  hasPdf: boolean;
  hasHosted: boolean;
  hasReceipt: boolean;
  /** Primary document kind for Platform CTA — receipt preferred when paid. */
  documentKind: "pdf" | "hosted" | "receipt" | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function collectKnownStripeInvoiceIdsFromPaymentEvents(
  events: Array<{
    provider_event_id?: unknown;
    status?: unknown;
    event_type?: unknown;
    customer_id?: unknown;
    raw_payload?: unknown;
  }>
): Array<{ invoiceId: string; organizationId: string | null; providerEventId: string | null }> {
  const out: Array<{
    invoiceId: string;
    organizationId: string | null;
    providerEventId: string | null;
  }> = [];
  const seen = new Set<string>();

  for (const row of events) {
    const status = typeof row.status === "string" ? row.status.trim() : "";
    if (status === "superseded_by_canonical_evt") continue;
    const providerEventId =
      typeof row.provider_event_id === "string" ? row.provider_event_id.trim() : "";
    if (providerEventId && !providerEventId.startsWith("evt_")) continue;
    const eventType = typeof row.event_type === "string" ? row.event_type.trim() : "";
    if (eventType && eventType !== "payment_succeeded" && !eventType.includes("invoice")) {
      continue;
    }

    const payload = asRecord(row.raw_payload);
    if (!payload) continue;
    const extracted = extractCheckoutAmountMajor(payload);
    const organizationId =
      extracted.organizationId ||
      (typeof row.customer_id === "string" ? row.customer_id : null);
    if (isExcludedCommerceOrg(organizationId)) continue;

    const invoiceCandidates = [payload.invoice, payload.id];
    for (const candidate of invoiceCandidates) {
      if (typeof candidate !== "string" || !candidate.startsWith("in_")) continue;
      if (seen.has(candidate)) continue;
      seen.add(candidate);
      out.push({
        invoiceId: candidate,
        organizationId,
        providerEventId: providerEventId || null,
      });
    }
  }

  return out;
}

export async function buildPlatformSaasInvoiceRows(input: {
  events: Array<{
    provider_event_id?: unknown;
    status?: unknown;
    event_type?: unknown;
    customer_id?: unknown;
    raw_payload?: unknown;
  }>;
  retrieveInvoice?: typeof retrieveStripeHostedInvoiceById;
  limit?: number;
}): Promise<PlatformSaasInvoiceRow[]> {
  const retrieve = input.retrieveInvoice ?? retrieveStripeHostedInvoiceById;
  const refs = collectKnownStripeInvoiceIdsFromPaymentEvents(input.events).slice(
    0,
    Math.min(Math.max(input.limit ?? 40, 1), 80)
  );
  const rows: PlatformSaasInvoiceRow[] = [];

  for (const ref of refs) {
    const invoice = await retrieve({ invoiceId: ref.invoiceId });
    if (!invoice?.id) continue;
    rows.push({
      id: invoice.id,
      number: invoice.number ?? null,
      status: invoice.status ?? "unknown",
      currency: invoice.currency ? invoice.currency.toUpperCase() : null,
      amountMajor:
        typeof invoice.amount_paid === "number" && Number.isFinite(invoice.amount_paid)
          ? invoice.amount_paid / 100
          : null,
      issuedAt:
        typeof invoice.created === "number"
          ? new Date(invoice.created * 1000).toISOString()
          : null,
      paidAt:
        invoice.status === "paid" && typeof invoice.created === "number"
          ? new Date(invoice.created * 1000).toISOString()
          : null,
      organizationId: ref.organizationId,
      providerEventId: ref.providerEventId,
      provider: "stripe",
      hasPdf: Boolean(invoice.invoice_pdf),
      hasHosted: Boolean(invoice.hosted_invoice_url),
      hasReceipt: Boolean(invoice.receipt_url),
      documentKind:
        (invoice.status ?? "").toLowerCase() === "paid" && invoice.receipt_url
          ? "receipt"
          : invoice.invoice_pdf
            ? "pdf"
            : invoice.hosted_invoice_url
              ? "hosted"
              : invoice.receipt_url
                ? "receipt"
                : null,
    });
  }

  return rows;
}
