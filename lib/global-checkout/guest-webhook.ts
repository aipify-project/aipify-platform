/**
 * Guest public-checkout webhook bridge — after Stripe signature verification.
 * Records verified payment against purchase_ref. Never invents org/customer UUIDs.
 * License binding happens only during secure activation (separate binder).
 */

import { createServiceRoleClient } from "@/lib/supabase/service-role";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function metaString(meta: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!meta) return "";
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

export async function maybeRecordGuestPublicCheckoutFromAuthorizedStripe(input: {
  eventId: string;
  eventType: string;
  object: Record<string, unknown>;
}): Promise<{ attempted: boolean; applied: boolean; reason?: string; purchaseId?: string }> {
  if (input.eventType !== "checkout.session.completed") {
    return { attempted: false, applied: false, reason: "event_not_checkout_completed" };
  }

  const meta = asRecord(input.object.metadata);
  const channel = metaString(meta, ["aipify_checkout_channel"]);
  if (channel !== "public_guest") {
    return { attempted: false, applied: false, reason: "not_public_guest_channel" };
  }

  const paymentStatus =
    typeof input.object.payment_status === "string" ? input.object.payment_status : "";
  if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    return { attempted: true, applied: false, reason: "payment_not_paid" };
  }

  const purchaseRef = metaString(meta, ["aipify_purchase_ref", "purchase_ref"]);
  if (!purchaseRef.startsWith("pcr_")) {
    return { attempted: true, applied: false, reason: "purchase_ref_required" };
  }

  const customerDetails = asRecord(input.object.customer_details);
  const buyerEmail =
    (typeof customerDetails?.email === "string" && customerDetails.email) ||
    (typeof input.object.customer_email === "string" ? input.object.customer_email : "") ||
    "";

  const intervalRaw = metaString(meta, ["billing_interval"]);
  const billingInterval = intervalRaw === "annual" || intervalRaw === "year" ? "year" : "month";

  const amountRaw = metaString(meta, ["amount"]);
  const amountMajor =
    amountRaw && Number.isFinite(Number(amountRaw)) ? Number(amountRaw) : null;

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc("record_public_checkout_payment_verified", {
      p_purchase_ref: purchaseRef,
      p_stripe_event_id: input.eventId,
      p_stripe_checkout_session_id:
        typeof input.object.id === "string" ? input.object.id : null,
      p_stripe_customer_id:
        typeof input.object.customer === "string" ? input.object.customer : null,
      p_stripe_subscription_id:
        typeof input.object.subscription === "string" ? input.object.subscription : null,
      p_stripe_invoice_id:
        typeof input.object.invoice === "string" ? input.object.invoice : null,
      p_buyer_email: buyerEmail || null,
      p_company_name: metaString(meta, ["company_name"]) || null,
      p_tax_id: metaString(meta, ["tax_id"]) || null,
      p_billing_address: customerDetails?.address ?? {},
      p_product_family: metaString(meta, ["product_family"]) || null,
      p_product_key: metaString(meta, ["product_key", "plan_key"]) || null,
      p_plan_key: metaString(meta, ["plan_key"]) || null,
      p_billing_interval: billingInterval,
      p_offer_id: metaString(meta, ["commerce_offer_id", "offer_id"]) || null,
      p_currency: metaString(meta, ["currency"]) || null,
      p_amount_major: amountMajor,
      p_locale: metaString(meta, ["locale"]) || null,
      p_sales_link_code: metaString(meta, ["sales_link_code"]) || null,
    });

    if (error) {
      // Core store may not be applied yet — fail closed without throwing.
      return {
        attempted: true,
        applied: false,
        reason: error.message?.includes("function")
          ? "activation_store_rpc_missing"
          : "rpc_failed",
      };
    }

    const row = asRecord(data);
    if (row?.ok === true) {
      return {
        attempted: true,
        applied: true,
        reason: row.replayed === true ? "replayed" : "recorded",
        purchaseId: typeof row.purchase_id === "string" ? row.purchase_id : undefined,
      };
    }
    return {
      attempted: true,
      applied: false,
      reason: typeof row?.error === "string" ? row.error : "record_rejected",
    };
  } catch {
    return { attempted: true, applied: false, reason: "record_exception" };
  }
}
