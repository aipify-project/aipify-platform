import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { encryptIntegrationPortalCredential } from "@/lib/app-portal/integrations/credential-crypto";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  CIC_VAULT_PROVIDER_KEYS,
  getShopifyPlatformAppEnv,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import {
  exchangeShopifyAccessToken,
  fingerprintShopifyToken,
  normalizeShopifyShopDomain,
} from "@/lib/commerce-integration-center/shopify-oauth";
import { verifyShopifyOAuthCallbackHmac } from "@/lib/commerce-integration-center/shopify-hmac";
import { SHOPIFY_REQUESTED_SCOPES } from "@/lib/commerce-integration-center/adapters/shopify";
import {
  SHOPIFY_OAUTH_PENDING_COOKIE,
  SHOPIFY_OAUTH_PENDING_MAX_AGE_SEC,
  serializeShopifyOAuthPending,
} from "@/lib/commerce-integration-center/shopify-oauth-pending";

const OAUTH_COOKIE = "aipify_cic_shopify_oauth";
const SETTINGS_TRACKING =
  "/app/sales-partner/settings?tab=tracking&cic=shopify";

function redirectWith(request: Request, query: Record<string, string>) {
  const u = new URL(SETTINGS_TRACKING, request.url);
  for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  return NextResponse.redirect(u);
}

/**
 * Core save_app_portal_integration_connection only writes vault rows when
 * setup_type = 'manual'. OAuth tokens are still OAuth in access_summary.auth_flow;
 * setup_type uses the vault-write path until a separate SQL YES expands oauth storage.
 */
async function saveShopifyVaultConnection(input: {
  encryptedCiphertext: string;
  shop: string;
  scope: string;
  tokenFingerprint: string;
  encryptionKeyFingerprint: string;
  envelopeVersion: number;
  organizationId: string | null;
  expiringOffline: boolean;
}) {
  const supabase = await createClient();
  return supabase.rpc("save_app_portal_integration_connection", {
    p_provider_key: CIC_VAULT_PROVIDER_KEYS.shopify,
    p_setup_type: "manual",
    p_permission_level: "read_only",
    p_approved_scopes: [...SHOPIFY_REQUESTED_SCOPES],
    p_api_key: input.encryptedCiphertext,
    p_access_summary: {
      provider: CIC_VAULT_PROVIDER_KEYS.shopify,
      auth_flow: "oauth",
      shop: input.shop,
      scope: input.scope,
      token_fingerprint: input.tokenFingerprint,
      encryption_key_fingerprint: input.encryptionKeyFingerprint,
      envelope_version: input.envelopeVersion,
      organization_id: input.organizationId,
      expiring_offline: input.expiringOffline,
      // Never store raw token/PII in access_summary.
    },
  });
}

export async function GET(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return redirectWith(request, { oauth: "denied", reason: "live_oauth_not_activated" });
    }

    const platform = getShopifyPlatformAppEnv();
    if (!platform) {
      return redirectWith(request, {
        oauth: "denied",
        reason: "platform_credentials_not_configured",
      });
    }

    const url = new URL(request.url);
    const oauthError = url.searchParams.get("error");
    if (oauthError) {
      return redirectWith(request, { oauth: "denied", reason: oauthError });
    }

    const code = url.searchParams.get("code")?.trim() ?? "";
    const state = url.searchParams.get("state")?.trim() ?? "";
    const shopParam = url.searchParams.get("shop")?.trim() ?? "";
    if (!code || !state) {
      return redirectWith(request, { oauth: "denied", reason: "missing_code_or_state" });
    }

    if (
      !verifyShopifyOAuthCallbackHmac({
        searchParams: url.searchParams,
        clientSecret: platform.clientSecret,
      })
    ) {
      return redirectWith(request, { oauth: "denied", reason: "hmac_invalid" });
    }

    const cookieStore = await cookies();
    const raw = cookieStore.get(OAUTH_COOKIE)?.value;
    cookieStore.delete(OAUTH_COOKIE);
    if (!raw) {
      return redirectWith(request, { oauth: "denied", reason: "missing_oauth_session" });
    }

    let session: { state?: string; shop?: string; organization_id?: string };
    try {
      session = JSON.parse(raw) as { state?: string; shop?: string; organization_id?: string };
    } catch {
      return redirectWith(request, { oauth: "denied", reason: "invalid_oauth_session" });
    }

    if (!session.state || session.state !== state) {
      return redirectWith(request, { oauth: "denied", reason: "state_mismatch" });
    }

    const shop = normalizeShopifyShopDomain(shopParam || session.shop || "");
    if (!shop || (session.shop && shop !== session.shop)) {
      return redirectWith(request, { oauth: "denied", reason: "shop_mismatch" });
    }

    const exchanged = await exchangeShopifyAccessToken({
      shop,
      code,
      clientId: platform.clientId,
      clientSecret: platform.clientSecret,
    });
    if ("error" in exchanged) {
      return redirectWith(request, { oauth: "denied", reason: exchanged.error });
    }

    // Vault stores access token; refresh token (if present) stored as opaque companion secret material.
    const vaultMaterial = exchanged.refreshToken
      ? JSON.stringify({
          access_token: exchanged.accessToken,
          refresh_token: exchanged.refreshToken,
          expires_in: exchanged.expiresIn,
          refresh_token_expires_in: exchanged.refreshTokenExpiresIn,
          scope: exchanged.scope,
        })
      : exchanged.accessToken;
    const encrypted = encryptIntegrationPortalCredential(vaultMaterial);
    if (!encrypted.ok) {
      // Fail-closed: never persist plaintext OAuth material when purpose KEK is missing.
      console.error("[cic/shopify/oauth/callback]", encrypted.code);
      return redirectWith(request, {
        oauth: "denied",
        reason: "encryption_key_missing",
      });
    }
    const fingerprint = fingerprintShopifyToken(exchanged.accessToken);
    const organizationId = session.organization_id ?? null;
    const expiringOffline = Boolean(exchanged.refreshToken);

    const { data, error } = await saveShopifyVaultConnection({
      encryptedCiphertext: encrypted.ciphertext,
      shop,
      scope: exchanged.scope,
      tokenFingerprint: fingerprint,
      encryptionKeyFingerprint: encrypted.keyFingerprint,
      envelopeVersion: encrypted.envelopeVersion,
      organizationId,
      expiringOffline,
    });

    if (error) {
      // Shopify install often completes before APP org membership is ready.
      // Hold encrypted material briefly; merchant completes bind in Sales Partner APP.
      console.error("[cic/shopify/oauth/callback]", error.message);
      cookieStore.set(
        SHOPIFY_OAUTH_PENDING_COOKIE,
        serializeShopifyOAuthPending({
          shop,
          encrypted_ciphertext: encrypted.ciphertext,
          token_fingerprint: fingerprint,
          encryption_key_fingerprint: encrypted.keyFingerprint,
          envelope_version: encrypted.envelopeVersion,
          scope: exchanged.scope,
          expiring_offline: expiringOffline,
          created_at: Date.now(),
        }),
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: SHOPIFY_OAUTH_PENDING_MAX_AGE_SEC,
          path: "/",
        },
      );
      return redirectWith(request, {
        oauth: "pending_bind",
        shop,
        fingerprint,
        reason: "app_organization_required",
      });
    }

    const row = (data ?? {}) as {
      connection_id?: string;
      status?: string;
      stored?: boolean;
      fingerprint?: string;
    };
    return redirectWith(request, {
      oauth: "authorized",
      connection_id: row.connection_id ?? "",
      status: row.status ?? "pending",
      shop,
      fingerprint,
      stored: row.stored === false ? "false" : "true",
    });
  } catch (error) {
    console.error(
      "[cic/shopify/oauth/callback]",
      error instanceof Error ? error.message : "error",
    );
    return redirectWith(request, { oauth: "denied", reason: "callback_failed" });
  }
}
