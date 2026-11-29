/**
 * Stripe hosted invoice list for APP Fakturaer.
 * Never synthesizes PDFs — only Stripe invoice_pdf / hosted_invoice_url.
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
  created?: number | null;
  invoice_pdf?: string | null;
  hosted_invoice_url?: string | null;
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

export async function retrieveStripeHostedInvoiceById(input: {
  invoiceId: string;
}): Promise<StripeHostedInvoice | null> {
  const secret = liveSecret();
  if (!secret) return null;
  const invoiceId = input.invoiceId.trim();
  if (!invoiceId.startsWith("in_")) return null;
  try {
    return await stripeGet<StripeHostedInvoice>(
      `/invoices/${encodeURIComponent(invoiceId)}`,
      secret
    );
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

  return Array.from(byId.values()).sort((a, b) => (b.created ?? 0) - (a.created ?? 0));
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
