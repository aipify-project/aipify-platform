import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { encryptIntegrationPortalCredential } from "@/lib/app-portal/integrations/credential-crypto";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  CIC_VAULT_PROVIDER_KEYS,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { WOOCOMMERCE_REQUESTED_SCOPES } from "@/lib/commerce-integration-center/adapters/woocommerce";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function normalizeStoreUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname || u.hostname.includes(" ")) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/**
 * WooCommerce merchant keys once via Platform → Core → APP vault stream.
 * Response: stored / fingerprint / status only — never plaintext.
 */
export async function POST(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        { ok: false, error: "live_vault_not_activated", liveOAuth: false, stored: false },
        { status: 403, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "unauthorized", stored: false },
        { status: 401, headers: NO_STORE },
      );
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.manage",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const body = (await request.json().catch(() => null)) as {
      storeUrl?: string;
      consumerKey?: string;
      consumerSecret?: string;
      /** Optional dedicated Woo webhook secret — never reuse consumer secret for HMAC. */
      webhookSecret?: string;
      merchant_consent?: boolean;
    } | null;

    if (!body?.merchant_consent) {
      return NextResponse.json(
        { ok: false, error: "merchant_consent_required", stored: false },
        { status: 400, headers: NO_STORE },
      );
    }

    const storeUrl = normalizeStoreUrl(body.storeUrl ?? "");
    const consumerKey = (body.consumerKey ?? "").trim();
    const consumerSecret = (body.consumerSecret ?? "").trim();
    if (!storeUrl || !consumerKey || !consumerSecret) {
      return NextResponse.json(
        { ok: false, error: "credentials_required", stored: false },
        { status: 400, headers: NO_STORE },
      );
    }

    const webhookSecret = (body.webhookSecret ?? "").trim();

    // Bundle store URL + keys as one vault secret; never return plaintext after save.
    const material = JSON.stringify({
      storeUrl,
      consumerKey,
      consumerSecret,
      ...(webhookSecret ? { webhookSecret } : {}),
    });
    const encrypted = encryptIntegrationPortalCredential(material);
    if (!encrypted.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "encryption_key_missing",
          error_code: encrypted.code,
          stored: false,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc("save_app_portal_integration_connection", {
      p_provider_key: CIC_VAULT_PROVIDER_KEYS.woocommerce,
      p_setup_type: "api_key",
      p_permission_level: "read_only",
      p_approved_scopes: [...WOOCOMMERCE_REQUESTED_SCOPES],
      p_api_key: encrypted.ciphertext,
      p_access_summary: {
        provider: CIC_VAULT_PROVIDER_KEYS.woocommerce,
        store_url: storeUrl,
        encryption_key_fingerprint: encrypted.keyFingerprint,
        envelope_version: encrypted.envelopeVersion,
        organization_id: access.context.organization_id,
        // Fingerprint presence only — never store raw webhook secret in summary.
        webhook_secret_configured: Boolean(webhookSecret),
      },
    });

    if (error) {
      console.error("[cic/woo/vault/save]", error.message);
      return NextResponse.json(
        { ok: false, error: "vault_save_failed", stored: false },
        { status: 400, headers: NO_STORE },
      );
    }

    const row = (data ?? {}) as Record<string, unknown>;
    return NextResponse.json(
      {
        ok: true,
        stored: true,
        connection_id: row.connection_id ?? null,
        status: row.status ?? "pending",
        fingerprint: encrypted.keyFingerprint,
        envelope_version: encrypted.envelopeVersion,
        masked_credential_hint: row.masked_credential_hint ?? null,
        store_url: storeUrl,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[cic/woo/vault/save]", error instanceof Error ? error.message : "error");
    return NextResponse.json(
      { ok: false, error: "vault_save_failed", stored: false },
      { status: 500, headers: NO_STORE },
    );
  }
}
