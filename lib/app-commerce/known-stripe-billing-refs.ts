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

export async function readKnownStripeBillingRefsForOrganization(input: {
  supabase: SupabaseClient;
  organizationId: string;
  limit?: number;
}): Promise<KnownStripeBillingRefs> {
  const organizationId = input.organizationId.trim();
  const invoiceIds: string[] = [];
  const subscriptionIds: string[] = [];
  const checkoutSessionIds: string[] = [];
  if (!organizationId) {
    return { invoiceIds, subscriptionIds, checkoutSessionIds };
  }

  const limit = Math.min(Math.max(input.limit ?? 40, 1), 100);
  const { data, error } = await input.supabase
    .from("payment_events")
    .select("raw_payload")
    .eq("provider", "stripe")
    .order("created_at", { ascending: false })
    .limit(limit);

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
    if (orgFromMeta && orgFromMeta !== organizationId) continue;

    pushUnique(checkoutSessionIds, payload.id, "cs_");
    pushUnique(invoiceIds, payload.invoice, "in_");
    pushUnique(subscriptionIds, payload.subscription, "sub_");
  }

  return { invoiceIds, subscriptionIds, checkoutSessionIds };
}
