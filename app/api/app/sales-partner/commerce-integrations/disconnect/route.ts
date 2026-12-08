import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { buildCicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";
import { revalidateAppPortalIntegrationSurfaces } from "@/lib/app-portal/integrations/invalidate-server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Disconnect / deactivate a CIC vault connection (Shopify or WooCommerce).
 * Reuses Core deactivate_app_portal_integration_connection — no parallel revoke store.
 */
export async function POST(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        { ok: false, error: "live_oauth_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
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
      connectionId?: string;
      connection_id?: string;
      providerId?: string;
    } | null;

    const connectionId = (
      body?.connectionId ??
      body?.connection_id ??
      ""
    ).trim();
    if (!connectionId) {
      return NextResponse.json(
        { ok: false, error: "connection_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc(
      "deactivate_app_portal_integration_connection",
      { p_connection_id: connectionId },
    );
    if (error) {
      return NextResponse.json(
        { ok: false, error: "deactivate_failed" },
        { status: 400, headers: NO_STORE },
      );
    }

    revalidateAppPortalIntegrationSurfaces();

    const providerId =
      body?.providerId === "shopify" || body?.providerId === "woocommerce"
        ? body.providerId
        : "unknown";

    const operational = buildCicOperationalEvent({
      kind: "connection_disconnected",
      providerId,
      connectionId,
      organizationId: access.context.organization_id,
      reasonCode: "merchant_disconnect",
    });

    return NextResponse.json(
      {
        ok: true,
        connection_id: connectionId,
        result: data ?? null,
        operational,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "[commerce-integrations/disconnect]",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { ok: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
