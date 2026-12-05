/**
 * Minimize Shopify order/webhook payloads to attribution-safe fields.
 * Forbid names, emails, phones, addresses and free-form customer blobs.
 */

const FORBIDDEN_KEYS = new Set([
  "email",
  "phone",
  "first_name",
  "last_name",
  "name",
  "customer",
  "billing_address",
  "shipping_address",
  "default_address",
  "browser_ip",
  "client_details",
  "note_attributes",
  "note",
]);

export type ShopifyAttributionOrderSlice = {
  externalOrderId: string;
  financialStatus: string | null;
  currency: string | null;
  netEligibleMinor: number | null;
  paidCaptured: boolean;
  lineItems: Array<{
    externalLineId: string | null;
    externalVariantId: string | null;
    externalProductId: string | null;
    quantity: number | null;
  }>;
  occurredAt: string;
};

export function assertNoForbiddenShopifyCustomerFields(
  body: Record<string, unknown>,
): { ok: true } | { ok: false; forbidden: string[] } {
  const hit: string[] = [];
  for (const key of Object.keys(body)) {
    if (FORBIDDEN_KEYS.has(key)) hit.push(key);
  }
  // Nested customer object is never accepted for storage paths.
  if (body.customer && typeof body.customer === "object") hit.push("customer");
  if (hit.length) return { ok: false, forbidden: [...new Set(hit)] };
  return { ok: true };
}

/**
 * Extract only attribution fields. Does not return customer PII even if present in raw JSON.
 */
export function extractShopifyAttributionOrderSlice(
  body: Record<string, unknown>,
): ShopifyAttributionOrderSlice | { error: "invalid_payload" } {
  const id = String(body.id ?? body.order_id ?? "");
  if (!id) return { error: "invalid_payload" };
  const financial =
    typeof body.financial_status === "string" ? body.financial_status : null;
  const paidCaptured =
    financial === "paid" || financial === "partially_refunded";
  const currency = typeof body.currency === "string" ? body.currency : null;
  const total =
    typeof body.total_price === "string"
      ? Math.round(Number(body.total_price) * 100)
      : null;

  const lineItemsRaw = Array.isArray(body.line_items) ? body.line_items : [];
  const lineItems = lineItemsRaw.slice(0, 200).map((row) => {
    const item = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    return {
      externalLineId: item.id != null ? String(item.id) : null,
      externalVariantId: item.variant_id != null ? String(item.variant_id) : null,
      externalProductId: item.product_id != null ? String(item.product_id) : null,
      quantity: typeof item.quantity === "number" ? item.quantity : null,
    };
  });

  return {
    externalOrderId: id,
    financialStatus: financial,
    currency,
    netEligibleMinor: Number.isFinite(total) ? total : null,
    paidCaptured,
    lineItems,
    occurredAt:
      typeof body.created_at === "string" ? body.created_at : new Date().toISOString(),
  };
}

/** Redact compliance webhook bodies for logs — IDs only. */
export function redactShopifyCompliancePayloadForAudit(
  topic: string,
  body: Record<string, unknown>,
): Record<string, unknown> {
  const customer =
    body.customer && typeof body.customer === "object"
      ? (body.customer as Record<string, unknown>)
      : null;
  return {
    topic,
    shop_id: body.shop_id ?? null,
    shop_domain: typeof body.shop_domain === "string" ? body.shop_domain : null,
    customer_id: customer?.id ?? null,
    // Never include email/phone in audit extracts.
    orders_requested: Array.isArray(body.orders_requested)
      ? body.orders_requested
      : undefined,
    orders_to_redact: Array.isArray(body.orders_to_redact)
      ? body.orders_to_redact
      : undefined,
    data_request_id:
      body.data_request && typeof body.data_request === "object"
        ? (body.data_request as Record<string, unknown>).id ?? null
        : null,
  };
}
