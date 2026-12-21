import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  CIC_PROVIDER_IDS,
  type CicProviderId,
} from "@/lib/commerce-integration-center";
import {
  CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED,
  getShopifyPlatformAppEnv,
} from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { prepareCicAuthorizeFlow } from "@/lib/commerce-integration-center/authorize-prep";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Server-truth authorize capability for CIC wizards.
 * Client must not infer Production env gates (those env vars are not public).
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "unauthorized" },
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

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json(
        { ok: false, error: "organization_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const url = new URL(request.url);
    const providerId = (url.searchParams.get("providerId") ?? "").trim();
    if (!(CIC_PROVIDER_IDS as readonly string[]).includes(providerId)) {
      return NextResponse.json(
        { ok: false, error: "provider_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    const prep = prepareCicAuthorizeFlow(providerId as CicProviderId);
    const liveOAuth = CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED;
    const platformAppConfigured =
      providerId === "shopify" ? getShopifyPlatformAppEnv() != null : true;

    const canAuthorize =
      liveOAuth &&
      commercial.ready &&
      commercial.mayOperate &&
      (prep.method === "oauth2" || prep.method === "api_key") &&
      (providerId !== "shopify" || platformAppConfigured);

    let blockedReason:
      | "live_not_activated"
      | "platform_app_missing"
      | "commercial_license_required"
      | "provider_not_ready"
      | null = null;
    if (!liveOAuth) blockedReason = "live_not_activated";
    else if (!commercial.ready || !commercial.mayOperate) {
      blockedReason = "commercial_license_required";
    } else if (prep.method === "not_prepared") blockedReason = "provider_not_ready";
    else if (providerId === "shopify" && !platformAppConfigured) {
      blockedReason = "platform_app_missing";
    }

    if (blockedReason) {
      console.info(
        "[commerce-integrations/authorize-status]",
        providerId,
        blockedReason,
        {
          liveOAuth,
          platformAppConfigured,
          commercialReady: commercial.ready,
          commercialMayOperate: commercial.mayOperate,
        },
      );
    }

    // Customer APP receives capability only — never env flags, YES tokens, or vault jargon.
    return NextResponse.json(
      {
        ok: true,
        providerId,
        canAuthorize,
        readiness: canAuthorize ? ("ready" as const) : ("unavailable" as const),
        method:
          prep.method === "oauth2" || prep.method === "api_key"
            ? prep.method
            : "not_prepared",
        startPath: prep.method === "oauth2" ? prep.startPath : null,
        vaultSavePath: prep.method === "api_key" ? prep.vaultSavePath : null,
        requestedScopes:
          prep.method === "oauth2" || prep.method === "api_key"
            ? [...prep.requestedScopes]
            : [],
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "[commerce-integrations/authorize-status]",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { ok: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
