import type { CommerceInvoiceReadModel } from "./types";

/**
 * APP only displays invoices issued by Platform/Stripe for the caller's tenant.
 * No synthetic PDF generation from UI state.
 *
 * Paid invoices: primary document is Stripe Charge receipt (payment proof).
 * Stripe invoice_pdf remains available as secondary invoice document and is not rewritten.
 */
export function buildCommerceInvoiceReadModel(input: {
  stripeHostedInvoices?: Array<{
    id: string;
    number?: string | null;
    status?: string | null;
    currency?: string | null;
    amount_paid?: number | null;
    created?: number | null;
    invoice_pdf?: string | null;
    hosted_invoice_url?: string | null;
    receipt_url?: string | null;
  }>;
  platformInvoicesAvailable?: boolean;
}): CommerceInvoiceReadModel {
  const stripe = input.stripeHostedInvoices ?? [];
  if (stripe.length > 0) {
    return {
      available: true,
      source: "stripe_hosted",
      invoices: stripe.map((invoice) => {
        const status = (invoice.status ?? "unknown").toLowerCase();
        const hasPdf = Boolean(invoice.invoice_pdf);
        const hasHosted = Boolean(invoice.hosted_invoice_url);
        const hasReceipt = Boolean(invoice.receipt_url);
        const base = `/api/app-commerce/invoices/${encodeURIComponent(invoice.id)}/document`;

        let documentKind: "pdf" | "hosted" | "receipt" | null = null;
        let pdfUrl: string | null = null;
        let invoiceDocumentUrl: string | null = null;

        if (status === "paid" && (hasReceipt || hasHosted || hasPdf)) {
          // Payment proof first — invoice_pdf alone can still show "amount due / pay online".
          documentKind = hasReceipt ? "receipt" : hasHosted ? "hosted" : "pdf";
          pdfUrl = `${base}?kind=${documentKind === "pdf" ? "pdf" : documentKind}`;
          if (hasPdf || hasHosted) {
            invoiceDocumentUrl = `${base}?kind=invoice`;
          }
        } else if (hasPdf || hasHosted) {
          documentKind = hasPdf ? "pdf" : "hosted";
          pdfUrl = `${base}?kind=${documentKind}`;
        }

        return {
          id: invoice.id,
          number: invoice.number ?? null,
          status: invoice.status ?? "unknown",
          currency: invoice.currency ? invoice.currency.toUpperCase() : null,
          amount:
            typeof invoice.amount_paid === "number" && Number.isFinite(invoice.amount_paid)
              ? invoice.amount_paid / 100
              : null,
          issuedAt:
            typeof invoice.created === "number"
              ? new Date(invoice.created * 1000).toISOString()
              : null,
          pdfUrl,
          documentKind,
          invoiceDocumentUrl,
        };
      }),
      blocker: null,
    };
  }

  if (input.platformInvoicesAvailable) {
    return {
      available: false,
      source: "platform_enterprise",
      invoices: [],
      blocker: "platform_invoice_bridge_not_wired_for_self_serve",
    };
  }

  return {
    available: false,
    source: "none",
    invoices: [],
    blocker: "no_authoritative_invoice_source",
  };
}
