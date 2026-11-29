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

export async function listStripeHostedInvoicesForCustomer(input: {
  stripeCustomerId: string;
  limit?: number;
}): Promise<StripeHostedInvoice[]> {
  const secret = liveSecret();
  if (!secret) return [];
  const customerId = input.stripeCustomerId.trim();
  if (!customerId.startsWith("cus_")) return [];

  const limit = Math.min(Math.max(input.limit ?? 20, 1), 50);
  const data = await stripeGet<{ data?: StripeHostedInvoice[] }>(
    `/invoices?customer=${encodeURIComponent(customerId)}&limit=${limit}`,
    secret
  );
  return Array.isArray(data.data) ? data.data : [];
}

export async function listStripeSubscriptionBillingForCustomer(input: {
  stripeCustomerId: string;
}): Promise<StripeSubscriptionBillingSummary[]> {
  const secret = liveSecret();
  if (!secret) return [];
  const customerId = input.stripeCustomerId.trim();
  if (!customerId.startsWith("cus_")) return [];

  const data = await stripeGet<{
    data?: Array<{
      id?: string;
      status?: string;
      current_period_end?: number;
      cancel_at_period_end?: boolean;
    }>;
  }>(`/subscriptions?customer=${encodeURIComponent(customerId)}&limit=10&status=all`, secret);

  const rows = Array.isArray(data.data) ? data.data : [];
  return rows
    .filter((row) => typeof row.id === "string" && typeof row.status === "string")
    .map((row) => ({
      id: row.id as string,
      status: row.status as string,
      currentPeriodEnd:
        typeof row.current_period_end === "number"
          ? new Date(row.current_period_end * 1000).toISOString()
          : null,
      cancelAtPeriodEnd: row.cancel_at_period_end === true,
    }));
}
