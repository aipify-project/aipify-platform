import { NextResponse } from "next/server";
import { getShopifyPlatformAppEnv } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import {
  buildShopifyComplianceDurablePlan,
  runShopifyComplianceDurable,
} from "@/lib/commerce-integration-center/shopify-compliance-durable";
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
 * - Valid → 200 acknowledgement + durable enqueue/process attempt
 * - Never log email/phone; IDs + shop_domain only
 * - Vault revoke for shop/redact requires owner YES env flag
 * SQL table/RPCs: sealed candidate — apply only after owner YES
 */
export async function POST(request: Request) {
  const platform = getShopifyPlatformAppEnv();
  if (!platform) {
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
  const plan = buildShopifyComplianceDurablePlan({
    topic,
    body,
    webhookId,
    rawBody,
  });

  if ("error" in plan) {
    return NextResponse.json(
      { ok: true, ignored: true },
      { status: 200, headers: NO_STORE },
    );
  }

  const durable = await runShopifyComplianceDurable(plan);

  console.info(
    "[shopify/compliance]",
    JSON.stringify({
      topic,
      idempotency_key: plan.webhook_idempotency_key,
      shop_domain: audit.shop_domain,
      shop_id: audit.shop_id,
      customer_id: audit.customer_id ?? null,
      status: durable.durable_execution,
      due_within_days: 30,
    }),
  );

  return NextResponse.json(
    {
      ok: true,
      topic,
      idempotency_key: plan.webhook_idempotency_key,
      acknowledged: true,
      durable_execution: durable.durable_execution,
      durable_ok: durable.ok,
    },
    { status: 200, headers: NO_STORE },
  );
}
