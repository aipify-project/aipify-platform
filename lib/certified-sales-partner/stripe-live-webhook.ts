/**
 * Fail-closed CSP commission capture from a signed Stripe LIVE webhook.
 * Default OFF until exact owner YES. Never reads partner_id from the client.
 * Period ordinal comes from the Core ledger, not checkout metadata.
 */
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { callCspRpc } from "./core-rpc";

const LIVE_PAID_EVENTS = new Set(["invoice.paid", "invoice.payment_succeeded"]);
const LIVE_REVERSAL_EVENTS = new Set([
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.funds_withdrawn",
]);

export function isCspStripeLiveWiringEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.AIPIFY_CSP_STRIPE_LIVE_WIRING === "1";
}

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

export function readCspStripeObjectMetadata(
  object: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!object) return null;
  const direct = asRecord(object.metadata);
  if (direct && Object.keys(direct).length > 0) return direct;
  const subscriptionDetails = asRecord(object.subscription_details);
  const subscriptionMeta = asRecord(subscriptionDetails?.metadata);
  if (subscriptionMeta && Object.keys(subscriptionMeta).length > 0) return subscriptionMeta;
  const parent = asRecord(object.parent);
  const parentDetails = asRecord(parent?.subscription_details);
  const parentMeta = asRecord(parentDetails?.metadata);
  if (parentMeta && Object.keys(parentMeta).length > 0) return parentMeta;
  return direct;
}

export function normalizeCspCommissionProductKey(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (key === "website_kompis" || key === "kompis-web") return "kompis_web";
  if (key === "kompis-bedrift") return "kompis_bedrift";
  if (key === "sales_partner" || key === "aipify_sales_partner") return "sales_partner_commercial";
  return key;
}

export function resolveCspLiveBillingInterval(meta: Record<string, unknown> | null): "monthly" | "annual" {
  const raw = metaString(meta, ["csp_billing_interval", "billing_interval"]).toLowerCase();
  if (raw === "annual" || raw === "year" || raw === "yearly") return "annual";
  return "monthly";
}

export function buildCspLiveCommissionEventId(input: {
  eventType: string;
  object: Record<string, unknown>;
  fallbackEventId: string;
}): string {
  const objectId = typeof input.object.id === "string" ? input.object.id.trim() : "";
  if (LIVE_PAID_EVENTS.has(input.eventType) && objectId) return `csp:invoice:${objectId}`;
  if (LIVE_REVERSAL_EVENTS.has(input.eventType) && objectId) return `csp:reversal:${objectId}`;
  return input.fallbackEventId;
}

async function readCurrentPaidPeriods(input: {
  customerOrgId: string;
  productKey: string;
}): Promise<number | null> {
  const supabase = createServiceRoleClient();
  const { data: product, error: productError } = await supabase
    .from("csp_sales_products")
    .select("id")
    .eq("product_key", input.productKey)
    .maybeSingle();
  if (productError || !product?.id) return null;

  const { data: attribution, error: attributionError } = await supabase
    .from("csp_attributed_registrations")
    .select("partner_id")
    .eq("customer_org_id", input.customerOrgId)
    .maybeSingle();
  if (attributionError) return null;
  if (!attribution?.partner_id) return 0;

  const { data: sale, error: saleError } = await supabase
    .from("csp_qualified_sales")
    .select("paid_periods_count")
    .eq("partner_id", attribution.partner_id)
    .eq("customer_org_id", input.customerOrgId)
    .eq("product_id", product.id)
    .maybeSingle();
  if (saleError) return null;
  const count = typeof sale?.paid_periods_count === "number" ? sale.paid_periods_count : 0;
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

export async function maybeApplyCspPaidPeriodFromAuthorizedStripeLive(input: {
  eventId: string;
  eventType: string;
  object: Record<string, unknown>;
  env?: Record<string, string | undefined>;
}): Promise<{ attempted: boolean; applied: boolean; reason?: string }> {
  if (!isCspStripeLiveWiringEnabled(input.env ?? process.env)) {
    return { attempted: false, applied: false, reason: "live_wiring_disabled" };
  }

  const paid = LIVE_PAID_EVENTS.has(input.eventType);
  const reversal = LIVE_REVERSAL_EVENTS.has(input.eventType);
  if (!paid && !reversal) {
    return { attempted: false, applied: false, reason: "event_not_mapped" };
  }

  if (paid) {
    const amountPaid = input.object.amount_paid;
    if (!(typeof amountPaid === "number" && Number.isFinite(amountPaid) && amountPaid > 0)) {
      return { attempted: false, applied: false, reason: "zero_amount_ignored" };
    }
  }

  const meta = readCspStripeObjectMetadata(input.object);
  const customerOrgId = metaString(meta, ["csp_customer_org_id", "customer_org_id", "aipify_org_id"]);
  const productKey = normalizeCspCommissionProductKey(
    metaString(meta, ["csp_product_key", "product_key", "plan_key"]),
  );
  if (!customerOrgId || !productKey) {
    return { attempted: false, applied: false, reason: "csp_metadata_required" };
  }

  const currentPaidPeriods = await readCurrentPaidPeriods({ customerOrgId, productKey });
  if (currentPaidPeriods == null) {
    return { attempted: true, applied: false, reason: "ledger_read_failed" };
  }

  const periodOrdinal = paid ? currentPaidPeriods + 1 : Math.max(1, currentPaidPeriods);
  const payload = {
    eventId: buildCspLiveCommissionEventId({
      eventType: input.eventType,
      object: input.object,
      fallbackEventId: input.eventId,
    }),
    eventType: reversal ? "chargeback" : "paid_period",
    customerOrgId,
    productKey,
    periodOrdinal,
    billingInterval: resolveCspLiveBillingInterval(meta),
  };

  try {
    const supabase = createServiceRoleClient();
    const result = await callCspRpc(supabase, "csp_apply_paid_period_event", {
      p_payload: payload,
    });
    if (!result.ready) {
      return { attempted: true, applied: false, reason: "core_rpc_not_ready" };
    }
    return { attempted: true, applied: true };
  } catch {
    return { attempted: true, applied: false, reason: "apply_failed" };
  }
}
