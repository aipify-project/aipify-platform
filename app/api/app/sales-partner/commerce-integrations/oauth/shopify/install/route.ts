import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  getShopifyPlatformAppEnv,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import {
  buildShopifyAuthorizeUrl,
  createShopifyOAuthState,
  normalizeShopifyShopDomain,
  resolveShopifyRedirectUri,
} from "@/lib/commerce-integration-center/shopify-oauth";
import { verifyShopifyOAuthCallbackHmac } from "@/lib/commerce-integration-center/shopify-hmac";

const OAUTH_COOKIE = "aipify_cic_shopify_oauth";

/**
 * Shopify-initiated install entry (App Store / Partners).
 * Accepts shop from Shopify query params — merchants must not type myshopify.com
 * during App Store installation (Shopify App Store requirement 2.3.1).
 */
export async function GET(request: Request) {
  if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
    return NextResponse.json(
      { ok: false, error: "live_oauth_not_activated" },
      { status: 403 },
    );
  }

  const platform = getShopifyPlatformAppEnv();
  if (!platform) {
    return NextResponse.json(
      { ok: false, error: "platform_credentials_not_configured" },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  if (
    url.searchParams.has("hmac") &&
    !verifyShopifyOAuthCallbackHmac({
      searchParams: url.searchParams,
      clientSecret: platform.clientSecret,
    })
  ) {
    return NextResponse.json({ ok: false, error: "hmac_invalid" }, { status: 401 });
  }

  const shop = normalizeShopifyShopDomain(url.searchParams.get("shop") ?? "");
  if (!shop) {
    return NextResponse.json({ ok: false, error: "invalid_shop_domain" }, { status: 400 });
  }

  const origin = url.origin;
  const redirectUri = resolveShopifyRedirectUri(origin, platform.redirectUri);
  const state = createShopifyOAuthState();

  const cookieStore = await cookies();
  cookieStore.set(
    OAUTH_COOKIE,
    JSON.stringify({
      state,
      shop,
      organization_id: null,
      source: "shopify_install",
    }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    },
  );

  const authorizeUrl = buildShopifyAuthorizeUrl({
    shop,
    clientId: platform.clientId,
    redirectUri,
    state,
  });

  return NextResponse.redirect(authorizeUrl);
}
