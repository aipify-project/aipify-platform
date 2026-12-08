/**
 * Shopify OAuth helpers for CIC live authorize.
 * Platform app credentials from env only — never invent or log secrets.
 */

import { createHash, randomBytes } from "node:crypto";
import { SHOPIFY_REQUESTED_SCOPES } from "./adapters/shopify-scopes";
import { getShopifyPlatformAppEnv } from "./live-oauth-vault-gate";

const SHOP_DOMAIN_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i;

export function normalizeShopifyShopDomain(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  const host = trimmed.split("/")[0] ?? "";
  if (!SHOP_DOMAIN_RE.test(host)) return null;
  return host;
}

export function createShopifyOAuthState(): string {
  return randomBytes(24).toString("base64url");
}

export function buildShopifyAuthorizeUrl(opts: {
  shop: string;
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const scopes = SHOPIFY_REQUESTED_SCOPES.join(",");
  const u = new URL(`https://${opts.shop}/admin/oauth/authorize`);
  u.searchParams.set("client_id", opts.clientId);
  u.searchParams.set("scope", scopes);
  u.searchParams.set("redirect_uri", opts.redirectUri);
  u.searchParams.set("state", opts.state);
  return u.toString();
}

export function resolveShopifyRedirectUri(
  requestOrigin: string,
  configured: string | null,
): string {
  if (configured) return configured;
  return `${requestOrigin.replace(/\/$/, "")}/api/app/sales-partner/commerce-integrations/oauth/shopify/callback`;
}

export async function exchangeShopifyAccessToken(opts: {
  shop: string;
  code: string;
  clientId: string;
  clientSecret: string;
}): Promise<
  | {
      accessToken: string;
      scope: string;
      expiresIn: number | null;
      refreshToken: string | null;
      refreshTokenExpiresIn: number | null;
    }
  | { error: string }
> {
  // New public apps must use expiring offline tokens (Shopify auth docs).
  const res = await fetch(`https://${opts.shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      code: opts.code,
      expiring: "1",
    }),
  });
  if (!res.ok) {
    return { error: "shopify_token_exchange_failed" };
  }
  const json = (await res.json()) as {
    access_token?: string;
    scope?: string;
    expires_in?: number;
    refresh_token?: string;
    refresh_token_expires_in?: number;
  };
  if (!json.access_token) return { error: "shopify_token_missing" };
  return {
    accessToken: json.access_token,
    scope: json.scope ?? "",
    expiresIn: typeof json.expires_in === "number" ? json.expires_in : null,
    refreshToken: typeof json.refresh_token === "string" ? json.refresh_token : null,
    refreshTokenExpiresIn:
      typeof json.refresh_token_expires_in === "number"
        ? json.refresh_token_expires_in
        : null,
  };
}

/** Opaque fingerprint for audit — never the raw token. */
export function fingerprintShopifyToken(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 16);
}

export function requireShopifyPlatformApp() {
  return getShopifyPlatformAppEnv();
}
