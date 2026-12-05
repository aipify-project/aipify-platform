import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getShopifyPlatformAppEnv } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { verifyShopifyWebhookHmacBase64 } from "@/lib/commerce-integration-center/shopify-hmac";
import { redactShopifyCompliancePayloadForAudit } from "@/lib/commerce-integration-center/shopify-privacy-minimize";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const COMPLIANCE_TOPICS = new Set([
  "customers/data_request",
  "customers/redact",
  "shop/redact",
]);

/**
 * Mandatory Shopify App Store compliance webhooks.
 * - Invalid HMAC → 401
 * - Valid → 200 acknowledgement; complete action within 30 days
 * - Never log email/phone; IDs + shop_domain only
 * Durable deletion/export execution for Production vault rows requires sealed YES
 * (see docs/platform/AIPIFY_SHOPIFY_COMPLIANCE_WEBHOOKS_YES_PACK.text).
 */
export async function POST(request: Request) {
  const platform = getShopifyPlatformAppEnv();
  if (!platform) {
    // Misconfigured app must not silently accept compliance traffic.
    return NextResponse.json(
      { ok: false, error: "platform_credentials_not_configured" },
      { status: 503, headers: NO_STORE },
    );
  }

  const rawBody = await request.text();
  const hmacHeader =
    request.headers.get("x-shopify-hmac-sha256") ??
    request.headers.get("X-Shopify-Hmac-SHA256") ??
    "";

  if (
    !verifyShopifyWebhookHmacBase64({
      rawBody,
      clientSecret: platform.clientSecret,
      hmacHeader,
    })
  ) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NO_STORE });
  }

  const topic =
    request.headers.get("x-shopify-topic") ??
    request.headers.get("X-Shopify-Topic") ??
    "";
  const webhookId =
    request.headers.get("x-shopify-webhook-id") ??
    request.headers.get("X-Shopify-Webhook-Id") ??
    "";

  if (!COMPLIANCE_TOPICS.has(topic)) {
    // Acknowledge unknown-but-signed deliveries without processing PII.
    return NextResponse.json(
      { ok: true, ignored: true },
      { status: 200, headers: NO_STORE },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }

  const audit = redactShopifyCompliancePayloadForAudit(topic, body);
  const idempotencyKey = webhookId
    ? createHash("sha256").update(webhookId).digest("hex").slice(0, 24)
    : createHash("sha256").update(rawBody).digest("hex").slice(0, 24);

  // Structured server log — redacted IDs only. No email/phone/raw body.
  console.info(
    "[shopify/compliance]",
    JSON.stringify({
      topic,
      idempotency_key: idempotencyKey,
      shop_domain: audit.shop_domain,
      shop_id: audit.shop_id,
      customer_id: audit.customer_id ?? null,
      status: "acknowledged_pending_owner_yes_durable_execution",
      due_within_days: 30,
    }),
  );

  // Lawful acknowledgement. Durable redact/export against Production vault/connections
  // is gated by sealed YES pack — do not invent deletion here.
  return NextResponse.json(
    {
      ok: true,
      topic,
      idempotency_key: idempotencyKey,
      acknowledged: true,
      durable_execution: "pending_owner_yes",
    },
    { status: 200, headers: NO_STORE },
  );
}
