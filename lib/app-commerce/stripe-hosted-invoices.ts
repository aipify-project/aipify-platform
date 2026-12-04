/**
 * Stripe hosted invoice list for APP Fakturaer.
 * Never synthesizes PDFs — only Stripe invoice_pdf / hosted_invoice_url / charge receipt_url.
 *
 * Stripe docs: invoice_pdf is the invoice document and can still show amount due after payment.
 * Authoritative payment proof is the Charge receipt_url (or hosted invoice page downloads).
 * Do not invent a second Core invoice — project Stripe documents only.
 */
import {
  classifyStripeApiFailure,
  isStripeSecretLiveMode,
  isStripeSecretTestMode,
} from "./checkout-policy";

const STRIPE_API = "https://api.stripe.com/v1";

export type StripeHostedInvoice = {
  id: string;
  number?: string | null;
  status?: string | null;
  currency?: string | null;
  amount_paid?: number | null;
  amount_remaining?: number | null;
  amount_due?: number | null;
  created?: number | null;
  invoice_pdf?: string | null;
  hosted_invoice_url?: string | null;
  /** Authoritative paid receipt from Charge — preferred for paid invoices. */
  receipt_url?: string | null;
  charge?: string | { id?: string; receipt_url?: string | null } | null;
  payment_intent?: string | { id?: string } | null;
  customer?: string | null;
};

export type StripeSubscriptionBillingSummary = {
  id: string;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

function liveSecret(): string | null {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return null;
  if (!isStripeSecretLiveMode(secret) || isStripeSecretTestMode(secret)) return null;
  return secret;
}

async function stripeGet<T>(path: string, secret: string): Promise<T> {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret}` },
  });
  const data = (await res.json()) as T & { error?: { message?: string; code?: string } };
  if (!res.ok) {
    const classified = classifyStripeApiFailure({
      status: res.status,
      message: data.error?.message ?? "stripe_get_failed",
    });
    throw new Error(classified.message ?? data.error?.message ?? "stripe_get_failed");
  }
  return data;
}

function asHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.startsWith("https://") ? trimmed : null;
}

function chargeIdFromInvoice(invoice: StripeHostedInvoice): string | null {
  const charge = invoice.charge;
  if (typeof charge === "string" && charge.startsWith("ch_")) return charge;
  if (charge && typeof charge === "object" && typeof charge.id === "string" && charge.id.startsWith("ch_")) {
    return charge.id;
  }
  return null;
}

function paymentIntentIdFromInvoice(invoice: StripeHostedInvoice): string | null {
  const pi = invoice.payment_intent;
  if (typeof pi === "string" && pi.startsWith("pi_")) return pi;
  if (pi && typeof pi === "object" && typeof pi.id === "string" && pi.id.startsWith("pi_")) {
    return pi.id;
  }
  return null;
}

/**
 * Resolve Stripe Charge receipt_url for a paid invoice.
 * Does not mutate Stripe or Core — read-only projection.
 */
export async function resolveStripeInvoiceReceiptUrl(input: {
  invoice: StripeHostedInvoice;
  secret?: string | null;
}): Promise<string | null> {
  const secret = input.secret ?? liveSecret();
  if (!secret) return null;
  const invoice = input.invoice;
  if ((invoice.status ?? "").toLowerCase() !== "paid") return null;

  if (invoice.charge && typeof invoice.charge === "object") {
    const embedded = asHttpsUrl(invoice.charge.receipt_url);
    if (embedded) return embedded;
  }

  const chargeId = chargeIdFromInvoice(invoice);
  if (chargeId) {
    try {
      const charge = await stripeGet<{ receipt_url?: string | null }>(
        `/charges/${encodeURIComponent(chargeId)}`,
        secret
      );
      const url = asHttpsUrl(charge.receipt_url);
      if (url) return url;
    } catch {
      /* fall through */
    }
  }

  const paymentIntentId = paymentIntentIdFromInvoice(invoice);
  if (paymentIntentId) {
    try {
      const pi = await stripeGet<{
        latest_charge?: string | { id?: string; receipt_url?: string | null } | null;
      }>(
        `/payment_intents/${encodeURIComponent(paymentIntentId)}?expand[]=latest_charge`,
        secret
      );
      const latest = pi.latest_charge;
      if (latest && typeof latest === "object") {
        const url = asHttpsUrl(latest.receipt_url);
        if (url) return url;
        if (typeof latest.id === "string" && latest.id.startsWith("ch_")) {
          const charge = await stripeGet<{ receipt_url?: string | null }>(
            `/charges/${encodeURIComponent(latest.id)}`,
            secret
          );
          const url2 = asHttpsUrl(charge.receipt_url);
          if (url2) return url2;
        }
      } else if (typeof latest === "string" && latest.startsWith("ch_")) {
        const charge = await stripeGet<{ receipt_url?: string | null }>(
          `/charges/${encodeURIComponent(latest)}`,
          secret
        );
        const url = asHttpsUrl(charge.receipt_url);
        if (url) return url;
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function enrichInvoiceDocuments(
  invoice: StripeHostedInvoice,
  secret: string
): Promise<StripeHostedInvoice> {
  if ((invoice.status ?? "").toLowerCase() !== "paid") return invoice;
  if (asHttpsUrl(invoice.receipt_url)) return invoice;
  const receiptUrl = await resolveStripeInvoiceReceiptUrl({ invoice, secret });
  if (!receiptUrl) return invoice;
  return { ...invoice, receipt_url: receiptUrl };
}

/**
 * Pick Stripe document URL for a requested kind.
 * Paid invoices: receipt is the payment proof; invoice_pdf remains the original invoice.
 */
export function selectStripeInvoiceDocumentUrl(input: {
  invoice: StripeHostedInvoice;
  kind: "pdf" | "hosted" | "receipt" | "invoice";
}): string | null {
  const { invoice, kind } = input;
  if (kind === "receipt") {
    return (
      asHttpsUrl(invoice.receipt_url) ??
      asHttpsUrl(invoice.hosted_invoice_url) ??
      asHttpsUrl(invoice.invoice_pdf)
    );
  }
  if (kind === "hosted") {
    return asHttpsUrl(invoice.hosted_invoice_url) ?? asHttpsUrl(invoice.invoice_pdf);
  }
  if (kind === "invoice") {
    return asHttpsUrl(invoice.invoice_pdf) ?? asHttpsUrl(invoice.hosted_invoice_url);
  }
  // kind=pdf: for paid prefer receipt (payment proof); unpaid keep invoice PDF.
  if ((invoice.status ?? "").toLowerCase() === "paid") {
    return (
      asHttpsUrl(invoice.receipt_url) ??
      asHttpsUrl(invoice.hosted_invoice_url) ??
      asHttpsUrl(invoice.invoice_pdf)
    );
  }
  return asHttpsUrl(invoice.invoice_pdf) ?? asHttpsUrl(invoice.hosted_invoice_url);
}

export async function retrieveStripeHostedInvoiceById(input: {
  invoiceId: string;
}): Promise<StripeHostedInvoice | null> {
  const secret = liveSecret();
  if (!secret) return null;
  const invoiceId = input.invoiceId.trim();
  if (!invoiceId.startsWith("in_")) return null;
  try {
    const invoice = await stripeGet<StripeHostedInvoice>(
      `/invoices/${encodeURIComponent(invoiceId)}`,
      secret
    );
    return enrichInvoiceDocuments(invoice, secret);
  } catch {
    return null;
  }
}

export async function listStripeHostedInvoicesForCustomer(input: {
  stripeCustomerId: string;
  limit?: number;
  /** Known invoice ids from Core payment_events — used when list is empty or permission-limited. */
  knownInvoiceIds?: string[];
}): Promise<StripeHostedInvoice[]> {
  const secret = liveSecret();
  if (!secret) return [];
  const customerId = input.stripeCustomerId.trim();
  if (!customerId.startsWith("cus_")) return [];

  const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);
  let listed: StripeHostedInvoice[] = [];
  try {
    const data = await stripeGet<{ data?: StripeHostedInvoice[] }>(
      `/invoices?customer=${encodeURIComponent(customerId)}&limit=${limit}`,
      secret
    );
    listed = Array.isArray(data.data) ? data.data : [];
  } catch {
    listed = [];
  }

  const byId = new Map<string, StripeHostedInvoice>();
  for (const invoice of listed) {
    if (typeof invoice.id === "string" && invoice.id.startsWith("in_")) {
      byId.set(invoice.id, invoice);
    }
  }

  for (const rawId of input.knownInvoiceIds ?? []) {
    const invoiceId = typeof rawId === "string" ? rawId.trim() : "";
    if (!invoiceId.startsWith("in_") || byId.has(invoiceId)) continue;
    const retrieved = await retrieveStripeHostedInvoiceById({ invoiceId });
    if (!retrieved?.id) continue;
    // Tenant boundary: only accept invoices that belong to this Stripe customer.
    const invoiceCustomer =
      typeof (retrieved as { customer?: unknown }).customer === "string"
        ? String((retrieved as { customer?: string }).customer)
        : null;
    if (invoiceCustomer && invoiceCustomer !== customerId) continue;
    byId.set(retrieved.id, retrieved);
  }

  const enriched: StripeHostedInvoice[] = [];
  for (const invoice of byId.values()) {
    enriched.push(await enrichInvoiceDocuments(invoice, secret));
  }

  return enriched.sort((a, b) => (b.created ?? 0) - (a.created ?? 0));
}

export async function retrieveStripeSubscriptionBillingById(input: {
  subscriptionId: string;
}): Promise<StripeSubscriptionBillingSummary | null> {
  const secret = liveSecret();
  if (!secret) return null;
  const subscriptionId = input.subscriptionId.trim();
  if (!subscriptionId.startsWith("sub_")) return null;
  try {
    const row = await stripeGet<{
      id?: string;
      status?: string;
      current_period_end?: number;
      cancel_at_period_end?: boolean;
    }>(`/subscriptions/${encodeURIComponent(subscriptionId)}`, secret);
    if (typeof row.id !== "string" || typeof row.status !== "string") return null;
    return {
      id: row.id,
      status: row.status,
      currentPeriodEnd:
        typeof row.current_period_end === "number"
          ? new Date(row.current_period_end * 1000).toISOString()
          : null,
      cancelAtPeriodEnd: row.cancel_at_period_end === true,
    };
  } catch {
    return null;
  }
}

export async function listStripeSubscriptionBillingForCustomer(input: {
  stripeCustomerId: string;
  knownSubscriptionIds?: string[];
}): Promise<StripeSubscriptionBillingSummary[]> {
  const secret = liveSecret();
  if (!secret) return [];
  const customerId = input.stripeCustomerId.trim();
  if (!customerId.startsWith("cus_")) return [];

  let rows: Array<{
    id?: string;
    status?: string;
    current_period_end?: number;
    cancel_at_period_end?: boolean;
  }> = [];
  try {
    const data = await stripeGet<{
      data?: Array<{
        id?: string;
        status?: string;
        current_period_end?: number;
        cancel_at_period_end?: boolean;
      }>;
    }>(`/subscriptions?customer=${encodeURIComponent(customerId)}&limit=10&status=all`, secret);
    rows = Array.isArray(data.data) ? data.data : [];
  } catch {
    rows = [];
  }

  const byId = new Map<string, StripeSubscriptionBillingSummary>();
  for (const row of rows) {
    if (typeof row.id !== "string" || typeof row.status !== "string") continue;
    byId.set(row.id, {
      id: row.id,
      status: row.status,
      currentPeriodEnd:
        typeof row.current_period_end === "number"
          ? new Date(row.current_period_end * 1000).toISOString()
          : null,
      cancelAtPeriodEnd: row.cancel_at_period_end === true,
    });
  }

  for (const rawId of input.knownSubscriptionIds ?? []) {
    const subscriptionId = typeof rawId === "string" ? rawId.trim() : "";
    if (!subscriptionId.startsWith("sub_") || byId.has(subscriptionId)) continue;
    const retrieved = await retrieveStripeSubscriptionBillingById({ subscriptionId });
    if (retrieved) byId.set(retrieved.id, retrieved);
  }

  return Array.from(byId.values());
}
