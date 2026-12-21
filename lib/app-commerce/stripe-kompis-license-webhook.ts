/**
 * After Stripe signature verification: activate Kompis Web / Kompis Bedrift
 * entitlements from a verified paid checkout. Fail-closed / best-effort.
 * Checkout flags stay closed until a separate owner YES.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  kompisPaidThroughAt,
  resolveKompisPaidLicense,
} from "./kompis-paid-license-level";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

export type KompisLicenseWebhookResult = {
  attempted: boolean;
  applied: boolean;
  reason?: string;
  productKey?: string;
  planOrVariant?: string;
};

export function evaluateKompisPaidFulfillmentGate(input: {
  eventType: string;
  object: Record<string, unknown>;
}): KompisLicenseWebhookResult & {
  customerId?: string;
  paymentRef?: string;
  stripePriceId?: string | null;
  paidThroughAt?: string;
  interval?: "month" | "year";
} {
  if (input.eventType !== "checkout.session.completed") {
    return { attempted: false, applied: false, reason: "event_not_checkout_completed" };
  }

  const paymentStatus =
    typeof input.object.payment_status === "string" ? input.object.payment_status : "";
  if (paymentStatus && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    return { attempted: false, applied: false, reason: "payment_not_paid" };
  }

  const meta = asRecord(input.object.metadata);
  const resolved = resolveKompisPaidLicense(meta);
  if (!resolved) {
    const productKey = metaString(meta, ["product_key", "plan_key", "csp_product_key"]).toLowerCase();
    if (
      productKey === "kompis_web" ||
      productKey === "website_kompis" ||
      productKey === "kompis_bedrift"
    ) {
      return { attempted: true, applied: false, reason: "kompis_plan_unresolved" };
    }
    return { attempted: false, applied: false, reason: "not_kompis_paid_product" };
  }

  const customerId = metaString(meta, [
    "aipify_customer_id",
    "customer_id",
    "aipify_org_id",
    "organization_id",
  ]);
  if (!customerId || !UUID_RE.test(customerId)) {
    return {
      attempted: true,
      applied: false,
      reason: "customer_required",
      productKey: resolved.productKey,
    };
  }

  const sessionId = typeof input.object.id === "string" ? input.object.id : "";
  const stripePriceIdRaw = metaString(meta, ["stripe_price_id", "stripePriceId"]);
  const stripePriceId = stripePriceIdRaw.startsWith("price_") ? stripePriceIdRaw : null;

  return {
    attempted: true,
    applied: false,
    productKey: resolved.productKey,
    planOrVariant: resolved.productKey === "kompis_web" ? resolved.plan : resolved.variant,
    customerId,
    paymentRef: sessionId,
    stripePriceId,
    interval: resolved.interval,
    paidThroughAt: kompisPaidThroughAt(resolved.interval),
  };
}

export async function maybeActivateKompisLicensesFromAuthorizedStripe(input: {
  eventId: string;
  eventType: string;
  object: Record<string, unknown>;
}): Promise<KompisLicenseWebhookResult> {
  const gate = evaluateKompisPaidFulfillmentGate(input);
  if (!gate.attempted || gate.reason) {
    return {
      attempted: gate.attempted,
      applied: false,
      reason: gate.reason,
      productKey: gate.productKey,
      planOrVariant: gate.planOrVariant,
    };
  }

  const paymentRef = input.eventId || gate.paymentRef || "";
  if (!paymentRef || paymentRef.length < 8) {
    return {
      attempted: true,
      applied: false,
      reason: "payment_ref_required",
      productKey: gate.productKey,
      planOrVariant: gate.planOrVariant,
    };
  }

  const rpc =
    gate.productKey === "kompis_web"
      ? "activate_kompis_web_license_from_payment"
      : "activate_kompis_bedrift_license_from_payment";

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc(rpc, {
      p_customer_id: gate.customerId,
      p_plan_or_variant: gate.planOrVariant,
      p_billing_interval: gate.interval,
      p_payment_ref: paymentRef,
      p_stripe_price_id: gate.stripePriceId,
      p_paid_through_at: gate.paidThroughAt,
    });
    if (error) {
      const message = error.message || "activate_rpc_error";
      const missing =
        /does not exist|could not find|schema cache/i.test(message) ||
        error.code === "PGRST202";
      return {
        attempted: true,
        applied: false,
        reason: missing ? "fulfillment_rpc_unavailable" : message,
        productKey: gate.productKey,
        planOrVariant: gate.planOrVariant,
      };
    }
    const row = asRecord(data);
    const ok = row?.ok === true;
    return {
      attempted: true,
      applied: ok,
      reason: ok ? undefined : "activate_rpc_not_ok",
      productKey: gate.productKey,
      planOrVariant: gate.planOrVariant,
    };
  } catch {
    return {
      attempted: true,
      applied: false,
      reason: "activate_failed",
      productKey: gate.productKey,
      planOrVariant: gate.planOrVariant,
    };
  }
}
