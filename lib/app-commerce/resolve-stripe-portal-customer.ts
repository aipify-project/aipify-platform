/**
 * Resolve Stripe cus_* for Billing Portal — tenant-scoped, never client-trusted.
 * Prefer payment_profiles; fall back to payment_events payloads already bound to the org.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readStripeCustomerIdForAipifyCustomer } from "./stripe-payment-profile";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pickCus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.startsWith("cus_") ? trimmed : null;
}

export type StripePortalCustomerResolution =
  | { ok: true; stripeCustomerId: string; source: "payment_profile" | "payment_events" }
  | {
      ok: false;
      reason:
        | "tenant_required"
        | "stripe_customer_missing"
        | "payment_profile_unbound"
        | "read_failed";
    };

/**
 * Authoritative portal customer for the signed-in tenant.
 * Does not invent cus_*; does not accept body/header customer ids from the client.
 */
export async function resolveStripeCustomerForBillingPortal(input: {
  supabase: SupabaseClient;
  aipifyCustomerId: string;
}): Promise<StripePortalCustomerResolution> {
  const customerId = input.aipifyCustomerId.trim();
  if (!customerId) return { ok: false, reason: "tenant_required" };

  try {
    const fromProfile = await readStripeCustomerIdForAipifyCustomer({
      supabase: input.supabase,
      aipifyCustomerId: customerId,
    });
    if (fromProfile) {
      return { ok: true, stripeCustomerId: fromProfile, source: "payment_profile" };
    }

    const { data, error } = await input.supabase
      .from("payment_events")
      .select("raw_payload, customer_id")
      .eq("provider", "stripe")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) return { ok: false, reason: "read_failed" };
    if (!Array.isArray(data) || data.length === 0) {
      return { ok: false, reason: "stripe_customer_missing" };
    }

    for (const row of data) {
      const payload = asRecord(row.raw_payload);
      if (!payload) continue;
      const direct = pickCus(payload.customer);
      if (direct) {
        return { ok: true, stripeCustomerId: direct, source: "payment_events" };
      }
      const nested = asRecord(payload.object);
      const nestedCustomer = pickCus(nested?.customer);
      if (nestedCustomer) {
        return { ok: true, stripeCustomerId: nestedCustomer, source: "payment_events" };
      }
    }

    return { ok: false, reason: "payment_profile_unbound" };
  } catch {
    return { ok: false, reason: "read_failed" };
  }
}
