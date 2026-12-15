import { NextResponse } from "next/server";
import { getShopifyPlatformAppEnv } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { verifyShopifyWebhookHmacBase64 } from "@/lib/commerce-integration-center/shopify-hmac";
import { shopifyAdapter } from "@/lib/commerce-integration-center/adapters/shopify";
import { cicEventDedupeKey } from "@/lib/commerce-integration-center/event-inbox";
import { admitCicWebhookEvent } from "@/lib/commerce-integration-center/master-registry-bridge";
import { buildAgent1VerifiedPaymentHandoff } from "@/lib/commerce-integration-center/payment-handoff";
import { extractShopifyAttributionOrderSlice } from "@/lib/commerce-integration-center/shopify-privacy-minimize";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Process-local dedupe for duplicate webhook delivery within the same isolate. */
const seenKeys = new Set<string>();
const SEEN_CAP = 5_000;

const ORDER_TOPICS = new Set([
  "orders/create",
  "orders/updated",
  "orders/paid",
  "orders/cancelled",
  "refunds/create",
]);

/**
 * Shopify order webhooks for Sales Partner attribution.
 * - Invalid HMAC → 401
 * - Valid → normalize attribution-safe slice, admit inbox, build Agent 1 handoff
 * - Core ledger write remains fail-closed until Agent 1 ingest YES
 * - Never log customer PII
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
  const shopDomain =
    request.headers.get("x-shopify-shop-domain") ??
    request.headers.get("X-Shopify-Shop-Domain") ??
    "";
  const webhookId =
    request.headers.get("x-shopify-webhook-id") ??
    request.headers.get("X-Shopify-Webhook-Id") ??
    "";

  if (!ORDER_TOPICS.has(topic)) {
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

  // Validate attribution slice exists; do not persist raw body / PII.
  const slice = extractShopifyAttributionOrderSlice(body);
  if ("error" in slice) {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }

  const normalized = shopifyAdapter.normalizeEvent({ rawBody });
  if ("error" in normalized) {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }

  const connectionId = shopDomain
    ? `shopify:${shopDomain.toLowerCase()}`
    : `shopify:webhook:${webhookId || "unknown"}`;

  // Shop→tenant resolve remains separate; do not invent tenant from payload.
  const admitted = admitCicWebhookEvent({
    tenantId: null,
    connectionId,
    providerId: "shopify",
    externalAccountId: shopDomain || connectionId,
    domain: shopDomain || null,
    providerEventId: normalized.providerEventId,
    canonicalType: normalized.canonicalType,
    occurredAt: normalized.occurredAt,
    rawBody,
    signatureValid: true,
    seenKeys,
    correlationId: webhookId || normalized.providerEventId,
  });

  if (!admitted.ok) {
    if (admitted.reason === "duplicate") {
      return NextResponse.json(
        { ok: true, duplicate: true },
        { status: 200, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { ok: false, reason: admitted.reason, path: admitted.path },
      { status: 400, headers: NO_STORE },
    );
  }

  seenKeys.add(
    cicEventDedupeKey({
      providerId: "shopify",
      connectionId,
      providerEventId: normalized.providerEventId,
    }),
  );
  if (seenKeys.size > SEEN_CAP) {
    const first = seenKeys.values().next().value;
    if (first) seenKeys.delete(first);
  }

  // Tenant map + Core conversion ingest remain Agent 1 / owner YES.
  // Build contract shape only when paid + amounts present — never write ledger here.
  const handoffEligible =
    normalized.paidCaptured &&
    Boolean(normalized.currency) &&
    normalized.netEligibleMinor != null &&
    Boolean(normalized.economicOrderId);

  if (handoffEligible && normalized.currency && normalized.economicOrderId) {
    // Shape check only — empty tenant would fail readiness; leave unresolved.
    buildAgent1VerifiedPaymentHandoff({
      ownerTenantId: "pending_shop_tenant_resolve",
      programId: "tenant_commercial",
      providerId: "shopify",
      providerStoreId: connectionId,
      providerEventId: normalized.providerEventId,
      economicOrderId: normalized.economicOrderId,
      billingPeriodId: null,
      paidCaptured: true,
      currency: normalized.currency,
      netEligibleMinor: normalized.netEligibleMinor!,
      salesLinkToken: null,
      sellerMembershipId: null,
      occurredAtIso: normalized.occurredAt,
      signatureValid: true,
      sourceIsPaymentAuthoritative: true,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      admitted: true,
      topic,
      shop: shopDomain || null,
      paidCaptured: normalized.paidCaptured,
      handoffEligible,
      // Core conversion write requires shop→tenant resolve + Agent 1 ingest YES.
      ledgerWrite: "pending_agent1_ingest",
    },
    { status: 200, headers: NO_STORE },
  );
}
