/**
 * Short-lived pending Shopify OAuth vault material when APP org context is not yet ready.
 * Cookie holds already-encrypted ciphertext only — never plaintext tokens.
 */

export const SHOPIFY_OAUTH_PENDING_COOKIE = "aipify_cic_shopify_oauth_pending";
export const SHOPIFY_OAUTH_PENDING_MAX_AGE_SEC = 900;

export type ShopifyOAuthPendingPayload = {
  shop: string;
  encrypted_ciphertext: string;
  token_fingerprint: string;
  encryption_key_fingerprint: string;
  envelope_version: number;
  scope: string;
  expiring_offline: boolean;
  created_at: number;
};

export function serializeShopifyOAuthPending(payload: ShopifyOAuthPendingPayload): string {
  return JSON.stringify(payload);
}

export function parseShopifyOAuthPending(raw: string | null | undefined): ShopifyOAuthPendingPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ShopifyOAuthPendingPayload>;
    if (
      typeof parsed.shop !== "string" ||
      typeof parsed.encrypted_ciphertext !== "string" ||
      typeof parsed.token_fingerprint !== "string" ||
      typeof parsed.encryption_key_fingerprint !== "string" ||
      typeof parsed.envelope_version !== "number" ||
      typeof parsed.scope !== "string" ||
      typeof parsed.expiring_offline !== "boolean" ||
      typeof parsed.created_at !== "number"
    ) {
      return null;
    }
    if (!parsed.encrypted_ciphertext || !parsed.shop || !parsed.token_fingerprint) {
      return null;
    }
    if (Date.now() - parsed.created_at > SHOPIFY_OAUTH_PENDING_MAX_AGE_SEC * 1000) {
      return null;
    }
    return parsed as ShopifyOAuthPendingPayload;
  } catch {
    return null;
  }
}
