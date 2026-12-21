import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  getShopifyPlatformAppEnv,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { buildCicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";
import {
  buildShopifyAuthorizeUrl,
  createShopifyOAuthState,
  normalizeShopifyShopDomain,
  resolveShopifyRedirectUri,
} from "@/lib/commerce-integration-center/shopify-oauth";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const OAUTH_COOKIE = "aipify_cic_shopify_oauth";

export async function POST(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      const operational = buildCicOperationalEvent({
        kind: "connector_failure",
        providerId: "shopify",
        reasonCode: "live_oauth_not_activated",
      });
      return NextResponse.json(
        { ok: false, error: "live_oauth_not_activated", operational },
        { status: 403, headers: NO_STORE },
      );
    }

    const platform = getShopifyPlatformAppEnv();
    if (!platform) {
      const operational = buildCicOperationalEvent({
        kind: "connector_failure",
        providerId: "shopify",
        reasonCode: "platform_credentials_not_configured",
      });
      return NextResponse.json(
        {
          ok: false,
          error: "platform_credentials_not_configured",
          operational,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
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
      shop?: string;
      merchant_consent?: boolean;
    } | null;

    if (!body?.merchant_consent) {
      return NextResponse.json(
        { ok: false, error: "merchant_consent_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const shop = normalizeShopifyShopDomain(body.shop ?? "");
    if (!shop) {
      return NextResponse.json(
        { ok: false, error: "invalid_shop_domain" },
        { status: 400, headers: NO_STORE },
      );
    }

    const origin = new URL(request.url).origin;
    const redirectUri = resolveShopifyRedirectUri(origin, platform.redirectUri);
    const state = createShopifyOAuthState();

    const cookieStore = await cookies();
    cookieStore.set(
      OAUTH_COOKIE,
      JSON.stringify({
        state,
        shop,
        organization_id: access.context.organization_id,
        user_id: user.id,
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

    return NextResponse.json(
      { ok: true, authorize_url: authorizeUrl, shop },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[cic/shopify/oauth/start]", error instanceof Error ? error.message : "error");
    return NextResponse.json(
      { ok: false, error: "oauth_start_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
