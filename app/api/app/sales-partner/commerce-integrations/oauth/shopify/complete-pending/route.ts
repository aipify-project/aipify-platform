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
  CIC_VAULT_PROVIDER_KEYS,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { normalizeShopifyShopDomain } from "@/lib/commerce-integration-center/shopify-oauth";
import { SHOPIFY_REQUESTED_SCOPES } from "@/lib/commerce-integration-center/adapters/shopify";
import {
  parseShopifyOAuthPending,
  SHOPIFY_OAUTH_PENDING_COOKIE,
} from "@/lib/commerce-integration-center/shopify-oauth-pending";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Completes Shopify OAuth vault bind after APP organization context is ready.
 * Consumes httpOnly pending cookie (encrypted ciphertext only).
 */
export async function POST(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        { ok: false, error: "live_oauth_not_activated", stored: false },
        { status: 403, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized", stored: false },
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
      shop?: string;
      merchant_consent?: boolean;
    } | null;

    if (!body?.merchant_consent) {
      return NextResponse.json(
        { ok: false, error: "merchant_consent_required", stored: false },
        { status: 400, headers: NO_STORE },
      );
    }

    const expectedShop = normalizeShopifyShopDomain(body.shop ?? "");
    const cookieStore = await cookies();
    const pending = parseShopifyOAuthPending(cookieStore.get(SHOPIFY_OAUTH_PENDING_COOKIE)?.value);
    cookieStore.delete(SHOPIFY_OAUTH_PENDING_COOKIE);

    if (!pending) {
      return NextResponse.json(
        { ok: false, error: "pending_oauth_missing_or_expired", stored: false },
        { status: 410, headers: NO_STORE },
      );
    }

    if (expectedShop && pending.shop !== expectedShop) {
      return NextResponse.json(
        { ok: false, error: "shop_mismatch", stored: false },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc("save_app_portal_integration_connection", {
      p_provider_key: CIC_VAULT_PROVIDER_KEYS.shopify,
      p_setup_type: "manual",
      p_permission_level: "read_only",
      p_approved_scopes: [...SHOPIFY_REQUESTED_SCOPES],
      p_api_key: pending.encrypted_ciphertext,
      p_access_summary: {
        provider: CIC_VAULT_PROVIDER_KEYS.shopify,
        auth_flow: "oauth",
        shop: pending.shop,
        scope: pending.scope,
        token_fingerprint: pending.token_fingerprint,
        encryption_key_fingerprint: pending.encryption_key_fingerprint,
        envelope_version: pending.envelope_version,
        organization_id: access.context.organization_id,
        expiring_offline: pending.expiring_offline,
      },
    });

    if (error) {
      console.error("[cic/shopify/oauth/complete-pending]", error.message);
      return NextResponse.json(
        { ok: false, error: "vault_save_failed", stored: false },
        { status: 500, headers: NO_STORE },
      );
    }

    const row = (data ?? {}) as {
      connection_id?: string;
      status?: string;
      stored?: boolean;
      fingerprint?: string;
    };

    return NextResponse.json(
      {
        ok: true,
        stored: row.stored !== false,
        connection_id: row.connection_id ?? null,
        status: row.status ?? "pending",
        shop: pending.shop,
        fingerprint: pending.token_fingerprint,
        // Never return ciphertext or plaintext.
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "[cic/shopify/oauth/complete-pending]",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { ok: false, error: "complete_pending_failed", stored: false },
      { status: 500, headers: NO_STORE },
    );
  }
}
