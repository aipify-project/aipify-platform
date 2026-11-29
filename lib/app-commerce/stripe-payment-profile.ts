/**
 * Bind Stripe cus_* to Aipify customer for invoice/subscription reads.
 * Never overwrites Lifetime subscription rows — payment_profiles only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function upsertStripePaymentProfileForCustomer(input: {
  supabase: SupabaseClient;
  aipifyCustomerId: string;
  stripeCustomerId: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const customerId = input.aipifyCustomerId.trim();
  const stripeCustomerId = input.stripeCustomerId.trim();
  if (!UUID_RE.test(customerId)) return { ok: false, reason: "aipify_customer_invalid" };
  if (!stripeCustomerId.startsWith("cus_")) return { ok: false, reason: "stripe_customer_invalid" };

  const { data: existing, error: readError } = await input.supabase
    .from("payment_profiles")
    .select("id, provider_customer_id")
    .eq("customer_id", customerId)
    .maybeSingle();

  if (readError) return { ok: false, reason: readError.message || "payment_profile_read_failed" };

  if (existing?.id) {
    const { error } = await input.supabase
      .from("payment_profiles")
      .update({
        provider: "stripe",
        provider_customer_id: stripeCustomerId,
        payment_status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) return { ok: false, reason: error.message || "payment_profile_update_failed" };
    return { ok: true };
  }

  const { error } = await input.supabase.from("payment_profiles").insert({
    customer_id: customerId,
    provider: "stripe",
    provider_customer_id: stripeCustomerId,
    payment_status: "active",
  });
  if (error) return { ok: false, reason: error.message || "payment_profile_insert_failed" };
  return { ok: true };
}

export async function readStripeCustomerIdForAipifyCustomer(input: {
  supabase: SupabaseClient;
  aipifyCustomerId: string;
}): Promise<string | null> {
  const customerId = input.aipifyCustomerId.trim();
  if (!UUID_RE.test(customerId)) return null;
  const { data, error } = await input.supabase
    .from("payment_profiles")
    .select("provider, provider_customer_id")
    .eq("customer_id", customerId)
    .maybeSingle();
  if (error || !data) return null;
  const provider = typeof data.provider === "string" ? data.provider : "";
  const cus = typeof data.provider_customer_id === "string" ? data.provider_customer_id.trim() : "";
  if (provider !== "stripe" || !cus.startsWith("cus_")) return null;
  return cus;
}
