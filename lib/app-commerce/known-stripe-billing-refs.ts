/**
 * Read-only recovery of Stripe invoice/subscription ids from Core payment_events
 * for a tenant. Used when Stripe list endpoints are empty or permission-limited.
 * Never invents ids — only returns values already present on authoritative payloads.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type KnownStripeBillingRefs = {
  invoiceIds: string[];
  subscriptionIds: string[];
  checkoutSessionIds: string[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pushUnique(list: string[], value: unknown, prefix: string) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (!trimmed.startsWith(prefix)) return;
  if (!list.includes(trimmed)) list.push(trimmed);
}

/**
 * Authoritative SaaS invoice projection for APP/Platform:
 * Stripe invoice ids live on payment_events.raw_payload (not public.invoices).
 * public.invoices remains the manual/Lifetime/enterprise AIP-INV register —
 * do not invent parallel AIP-INV rows for the same Stripe in_*.
 */
export async function readKnownStripeBillingRefsForOrganization(input: {
  supabase: SupabaseClient;
  organizationId: string;
  /** When set, prefer tenant-scoped Core rows before metadata filtering. */
  customerId?: string | null;
  limit?: number;
}): Promise<KnownStripeBillingRefs> {
  const organizationId = input.organizationId.trim();
  const customerId =
    typeof input.customerId === "string" && input.customerId.trim()
      ? input.customerId.trim()
      : organizationId;
  const invoiceIds: string[] = [];
  const subscriptionIds: string[] = [];
  const checkoutSessionIds: string[] = [];
  if (!organizationId) {
    return { invoiceIds, subscriptionIds, checkoutSessionIds };
  }

  const limit = Math.min(Math.max(input.limit ?? 40, 1), 100);
  // Scope to tenant customer_id first — avoids losing older org refs when global
  // Stripe event volume grows past the limit window.
  let query = input.supabase
    .from("payment_events")
    .select("raw_payload, customer_id, provider_event_id")
    .eq("provider", "stripe")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (customerId) {
    query = query.eq("customer_id", customerId);
  }
  const { data, error } = await query;

  if (error || !Array.isArray(data)) {
    return { invoiceIds, subscriptionIds, checkoutSessionIds };
  }

  for (const row of data) {
    const payload = asRecord(row.raw_payload);
    if (!payload) continue;
    const metadata = asRecord(payload.metadata) ?? {};
    const orgFromMeta =
      (typeof metadata.aipify_org_id === "string" && metadata.aipify_org_id.trim()) ||
      (typeof metadata.customer_id === "string" && metadata.customer_id.trim()) ||
      (typeof metadata.aipify_customer_id === "string" && metadata.aipify_customer_id.trim()) ||
      "";
    const rowCustomer =
      typeof (row as { customer_id?: unknown }).customer_id === "string"
        ? String((row as { customer_id: string }).customer_id)
        : "";
    if (rowCustomer && rowCustomer !== organizationId && rowCustomer !== customerId) continue;
    if (orgFromMeta && orgFromMeta !== organizationId && orgFromMeta !== customerId) continue;

    pushUnique(checkoutSessionIds, payload.id, "cs_");
    pushUnique(invoiceIds, payload.invoice, "in_");
    // Checkout session payloads store the Stripe invoice on .invoice; invoice
    // objects may use .id — accept in_* only.
    pushUnique(invoiceIds, payload.id, "in_");
    pushUnique(subscriptionIds, payload.subscription, "sub_");
  }

  return { invoiceIds, subscriptionIds, checkoutSessionIds };
}
