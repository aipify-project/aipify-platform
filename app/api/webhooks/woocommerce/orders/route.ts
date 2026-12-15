import { NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { decryptIntegrationPortalCredential } from "@/lib/app-portal/integrations/credential-crypto";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { verifyWooCommerceWebhookSignature } from "@/lib/commerce-integration-center/woocommerce-webhook";
import { woocommerceAdapter } from "@/lib/commerce-integration-center/adapters/woocommerce";
import { cicEventDedupeKey } from "@/lib/commerce-integration-center/event-inbox";
import { admitCicWebhookEvent } from "@/lib/commerce-integration-center/master-registry-bridge";
import { buildAgent1VerifiedPaymentHandoff } from "@/lib/commerce-integration-center/payment-handoff";
import { buildCicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const seenKeys = new Set<string>();
const SEEN_CAP = 5_000;

function parseWooWebhookSecret(plaintext: string): string | null {
  try {
    const json = JSON.parse(plaintext) as { webhookSecret?: unknown };
    if (typeof json.webhookSecret === "string" && json.webhookSecret.trim()) {
      return json.webhookSecret.trim();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * WooCommerce order webhooks for Sales Partner attribution.
 * Delivery URL must include connection_id.
 * Requires get_cic_webhook_verify_material (service_role) — see YES pack candidate.
 * Invalid signature → 401. Core ledger write remains fail-closed.
 */
export async function POST(request: Request) {
  if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
    return NextResponse.json(
      { ok: false, error: "live_oauth_not_activated" },
      { status: 503, headers: NO_STORE },
    );
  }

  const url = new URL(request.url);
  const connectionId = (url.searchParams.get("connection_id") ?? "").trim();
  if (!connectionId) {
    return NextResponse.json(
      { ok: false, error: "connection_id_required" },
      { status: 400, headers: NO_STORE },
    );
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get("x-wc-webhook-signature") ??
    request.headers.get("X-WC-Webhook-Signature") ??
    "";

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return NextResponse.json(
      { ok: false, error: "service_role_unavailable" },
      { status: 503, headers: NO_STORE },
    );
  }

  const materialRes = await supabase.rpc("get_cic_webhook_verify_material", {
    p_connection_id: connectionId,
  });
  if (materialRes.error || !materialRes.data) {
    const missing = /does not exist|Could not find the function|schema cache/i.test(
      materialRes.error?.message ?? "",
    );
    const operational = buildCicOperationalEvent({
      kind: "invalid_webhook",
      providerId: "woocommerce",
      connectionId,
      reasonCode: missing ? "webhook_verify_rpc_pending" : "credential_unavailable",
    });
    return NextResponse.json(
      {
        ok: false,
        error: missing ? "webhook_verify_rpc_pending" : "credential_unavailable",
        operational,
      },
      { status: 503, headers: NO_STORE },
    );
  }

  const row = materialRes.data as {
    provider_key?: string;
    encrypted_payload?: string | null;
    expected_organization_id?: string | null;
  };
  if (String(row.provider_key ?? "") !== "woocommerce") {
    return NextResponse.json(
      { ok: false, error: "provider_mismatch" },
      { status: 401, headers: NO_STORE },
    );
  }

  const decrypted = decryptIntegrationPortalCredential(row.encrypted_payload);
  if (!decrypted.ok) {
    return NextResponse.json(
      { ok: false, error: "decrypt_failed" },
      { status: 401, headers: NO_STORE },
    );
  }

  const secret = parseWooWebhookSecret(decrypted.plaintext);
  if (!secret) {
    const operational = buildCicOperationalEvent({
      kind: "invalid_webhook",
      providerId: "woocommerce",
      connectionId,
      organizationId: row.expected_organization_id
        ? String(row.expected_organization_id)
        : null,
      reasonCode: "webhook_secret_missing",
    });
    return NextResponse.json(
      { ok: false, error: "webhook_secret_required", operational },
      { status: 503, headers: NO_STORE },
    );
  }

  if (
    !verifyWooCommerceWebhookSignature({
      rawBody,
      secret,
      signatureHeader: signature,
    })
  ) {
    const operational = buildCicOperationalEvent({
      kind: "invalid_webhook",
      providerId: "woocommerce",
      connectionId,
      reasonCode: "signature_invalid",
    });
    return NextResponse.json(
      { ok: false, operational },
      { status: 401, headers: NO_STORE },
    );
  }

  const topic =
    request.headers.get("x-wc-webhook-topic") ??
    request.headers.get("X-WC-Webhook-Topic") ??
    "";
  if (topic && !topic.includes("order")) {
    return NextResponse.json(
      { ok: true, ignored: true },
      { status: 200, headers: NO_STORE },
    );
  }

  const normalized = woocommerceAdapter.normalizeEvent({ rawBody });
  if ("error" in normalized) {
    return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
  }

  const tenantId = row.expected_organization_id
    ? String(row.expected_organization_id)
    : null;
  const admitted = admitCicWebhookEvent({
    tenantId,
    connectionId,
    providerId: "woocommerce",
    externalAccountId: connectionId,
    providerEventId: normalized.providerEventId,
    canonicalType: normalized.canonicalType,
    occurredAt: normalized.occurredAt,
    rawBody,
    signatureValid: true,
    seenKeys,
    correlationId: normalized.providerEventId,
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
      providerId: "woocommerce",
      connectionId,
      providerEventId: normalized.providerEventId,
    }),
  );
  if (seenKeys.size > SEEN_CAP) {
    const first = seenKeys.values().next().value;
    if (first) seenKeys.delete(first);
  }

  const handoffEligible =
    normalized.paidCaptured &&
    Boolean(normalized.currency) &&
    normalized.netEligibleMinor != null &&
    Boolean(normalized.economicOrderId);

  if (handoffEligible && normalized.currency && normalized.economicOrderId) {
    buildAgent1VerifiedPaymentHandoff({
      ownerTenantId: row.expected_organization_id
        ? String(row.expected_organization_id)
        : "pending_tenant_resolve",
      programId: "tenant_commercial",
      providerId: "woocommerce",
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
      topic: topic || null,
      paidCaptured: normalized.paidCaptured,
      handoffEligible,
      ledgerWrite: "pending_agent1_ingest",
    },
    { status: 200, headers: NO_STORE },
  );
}
