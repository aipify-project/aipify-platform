/**
 * Vault → live adapter credential bind for CIC Shopify / WooCommerce.
 * Server-only. Never log plaintext. Never invent credentials.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptIntegrationPortalCredential } from "@/lib/app-portal/integrations/credential-crypto";
import { CIC_VAULT_PROVIDER_KEYS } from "./live-oauth-vault-gate";
import { normalizeShopifyShopDomain } from "./shopify-oauth";
import type { CicProviderId } from "./types";
import {
  expectedVaultProviderKey,
  type CicLiveCredentials,
  type CicShopifyLiveCredentials,
  type CicWooCommerceLiveCredentials,
} from "./adapters/live-credentials";

export type {
  CicLiveCredentials,
  CicShopifyLiveCredentials,
  CicWooCommerceLiveCredentials,
} from "./adapters/live-credentials";
export { expectedVaultProviderKey } from "./adapters/live-credentials";

export type CicVaultCredentialBindFailure =
  | "live_oauth_not_activated"
  | "connection_required"
  | "credential_unavailable"
  | "decrypt_failed"
  | "provider_mismatch"
  | "invalid_credential_material"
  | "shop_domain_missing"
  | "store_url_missing";

export type CicVaultCredentialBindResult =
  | {
      ok: true;
      connectionId: string;
      providerKey: string;
      credentials: CicLiveCredentials;
      accessSummary: Record<string, unknown>;
      approvedScopes: string[];
      organizationId: string | null;
      companyId: string | null;
    }
  | { ok: false; error: CicVaultCredentialBindFailure };

type TestMaterialRow = {
  provider_key?: string;
  encrypted_payload?: string | null;
  encryption_key_fingerprint?: string | null;
  access_summary?: Record<string, unknown> | null;
  approved_scopes?: unknown;
  expected_organization_id?: string | null;
  company_id?: string | null;
};

function parseShopifyAccessToken(plaintext: string): {
  accessToken: string;
  scope: string | null;
} | null {
  const trimmed = plaintext.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    try {
      const json = JSON.parse(trimmed) as {
        access_token?: unknown;
        scope?: unknown;
      };
      const accessToken =
        typeof json.access_token === "string" ? json.access_token.trim() : "";
      if (!accessToken) return null;
      return {
        accessToken,
        scope: typeof json.scope === "string" ? json.scope : null,
      };
    } catch {
      return null;
    }
  }
  return { accessToken: trimmed, scope: null };
}

function parseWooMaterial(plaintext: string): {
  storeUrl: string;
  consumerKey: string;
  consumerSecret: string;
  webhookSecret: string | null;
} | null {
  try {
    const json = JSON.parse(plaintext) as {
      storeUrl?: unknown;
      consumerKey?: unknown;
      consumerSecret?: unknown;
      webhookSecret?: unknown;
    };
    const storeUrl = typeof json.storeUrl === "string" ? json.storeUrl.trim() : "";
    const consumerKey =
      typeof json.consumerKey === "string" ? json.consumerKey.trim() : "";
    const consumerSecret =
      typeof json.consumerSecret === "string" ? json.consumerSecret.trim() : "";
    if (!storeUrl || !consumerKey || !consumerSecret) return null;
    const webhookSecret =
      typeof json.webhookSecret === "string" && json.webhookSecret.trim()
        ? json.webhookSecret.trim()
        : null;
    return { storeUrl, consumerKey, consumerSecret, webhookSecret };
  } catch {
    return null;
  }
}

/**
 * Load + decrypt vault material for a verified connection.
 * Fail-closed on any missing/invalid piece — never fabricate live credentials.
 */
export async function bindCicVaultLiveCredentials(opts: {
  supabase: SupabaseClient;
  connectionId: string;
  providerId: CicProviderId;
}): Promise<CicVaultCredentialBindResult> {
  const connectionId = opts.connectionId.trim();
  if (!connectionId) return { ok: false, error: "connection_required" };

  const expectedKey = expectedVaultProviderKey(opts.providerId);
  if (!expectedKey) return { ok: false, error: "provider_mismatch" };

  const { data, error } = await opts.supabase.rpc(
    "get_app_portal_integration_test_material",
    { p_connection_id: connectionId },
  );
  if (error || !data) return { ok: false, error: "credential_unavailable" };

  const row = data as TestMaterialRow;
  const providerKey = String(row.provider_key ?? "").trim();
  if (providerKey !== expectedKey) {
    return { ok: false, error: "provider_mismatch" };
  }

  const decrypted = decryptIntegrationPortalCredential(row.encrypted_payload, {
    encryptionKeyFingerprint: row.encryption_key_fingerprint ?? null,
  });
  if (!decrypted.ok) return { ok: false, error: "decrypt_failed" };

  const accessSummary =
    row.access_summary && typeof row.access_summary === "object"
      ? row.access_summary
      : {};
  const approvedScopes = Array.isArray(row.approved_scopes)
    ? row.approved_scopes.filter((s): s is string => typeof s === "string")
    : [];

  if (opts.providerId === "shopify") {
    const parsed = parseShopifyAccessToken(decrypted.plaintext);
    if (!parsed) return { ok: false, error: "invalid_credential_material" };
    const shopRaw =
      typeof accessSummary.shop === "string" ? accessSummary.shop : "";
    const shop = normalizeShopifyShopDomain(shopRaw);
    if (!shop) return { ok: false, error: "shop_domain_missing" };
    return {
      ok: true,
      connectionId,
      providerKey,
      credentials: {
        providerId: "shopify",
        shop,
        accessToken: parsed.accessToken,
        scope: parsed.scope,
      },
      accessSummary,
      approvedScopes,
      organizationId: row.expected_organization_id
        ? String(row.expected_organization_id)
        : null,
      companyId: row.company_id ? String(row.company_id) : null,
    };
  }

  const woo = parseWooMaterial(decrypted.plaintext);
  if (!woo) return { ok: false, error: "invalid_credential_material" };
  const summaryStore =
    typeof accessSummary.store_url === "string"
      ? accessSummary.store_url.trim()
      : "";
  if (summaryStore && summaryStore !== woo.storeUrl) {
    // Prefer vault plaintext store URL; mismatch means rotation required.
    return { ok: false, error: "store_url_missing" };
  }

  return {
    ok: true,
    connectionId,
    providerKey,
    credentials: {
      providerId: "woocommerce",
      storeUrl: woo.storeUrl,
      consumerKey: woo.consumerKey,
      consumerSecret: woo.consumerSecret,
      webhookSecret: woo.webhookSecret,
    },
    accessSummary,
    approvedScopes,
    organizationId: row.expected_organization_id
      ? String(row.expected_organization_id)
      : null,
    companyId: row.company_id ? String(row.company_id) : null,
  };
}
