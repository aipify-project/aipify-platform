/**
 * Prefer verified Stripe checkout customer_details when payment_profiles
 * only holds a Core seed placeholder. Never invent street lines.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isInvoiceAddressPlaceholder } from "@/lib/platform-portal/customer-company-address";

export type InvoiceAddressCandidate = {
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
  source: "payment_profile" | "registration" | "stripe_checkout_customer_details" | "none";
  quality: "registered" | "partial" | "needs_verification" | "not_registered" | "unavailable";
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function pickBestInvoiceAddress(input: {
  registration?: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  } | null;
  paymentProfile?: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  } | null;
  stripeCheckout?: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  } | null;
}): InvoiceAddressCandidate {
  const reg = input.registration ?? null;
  const pay = input.paymentProfile ?? null;
  const stripe = input.stripeCheckout ?? null;

  if (pay && !isInvoiceAddressPlaceholder(pay) && (pay.street || pay.postalCode || pay.city || pay.country)) {
    const complete = Boolean(pay.street && pay.postalCode && pay.city && pay.country);
    return {
      ...pay,
      source: "payment_profile",
      quality: complete ? "registered" : "partial",
    };
  }

  if (reg && (reg.street || reg.postalCode || reg.city || reg.country)) {
    if (isInvoiceAddressPlaceholder(reg)) {
      // fall through
    } else {
      const complete = Boolean(reg.street && reg.postalCode && reg.city && reg.country);
      return {
        ...reg,
        source: "registration",
        quality: complete ? "registered" : "partial",
      };
    }
  }

  if (stripe && (stripe.street || stripe.postalCode || stripe.city || stripe.country)) {
    const complete = Boolean(stripe.street && stripe.postalCode && stripe.city && stripe.country);
    return {
      ...stripe,
      source: "stripe_checkout_customer_details",
      quality: complete ? "registered" : "partial",
    };
  }

  if (pay && isInvoiceAddressPlaceholder(pay)) {
    return {
      street: null,
      postalCode: null,
      city: null,
      country: null,
      source: "none",
      quality: "needs_verification",
    };
  }

  return {
    street: null,
    postalCode: null,
    city: null,
    country: null,
    source: "none",
    quality: "not_registered",
  };
}

export async function readStripeCheckoutCustomerAddress(input: {
  supabase: SupabaseClient;
  aipifyCustomerId: string;
}): Promise<{
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
} | null> {
  const customerId = input.aipifyCustomerId.trim();
  if (!customerId) return null;

  const { data, error } = await input.supabase
    .from("payment_events")
    .select("raw_payload")
    .eq("provider", "stripe")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error || !Array.isArray(data)) return null;

  for (const row of data) {
    const payload = asRecord(row.raw_payload);
    if (!payload) continue;
    const details = asRecord(payload.customer_details);
    const address = asRecord(details?.address);
    if (!address) continue;
    const street = clean(address.line1);
    const postalCode = clean(address.postal_code);
    const city = clean(address.city);
    const country = clean(address.country);
    if (street || postalCode || city || country) {
      return { street, postalCode, city, country };
    }
  }
  return null;
}
