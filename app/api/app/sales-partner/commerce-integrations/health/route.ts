import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { CIC_PROVIDER_IDS, type CicProviderId } from "@/lib/commerce-integration-center";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { runCicLiveHealth } from "@/lib/commerce-integration-center/run-live-catalog";
import { buildCicOperationalEvent } from "@/lib/commerce-integration-center/operational-events";

const NO_STORE = { "Cache-Control": "no-store" } as const;

async function recordCicHealthResult(
  supabase: Awaited<ReturnType<typeof createClient>>,
  connectionId: string,
  payload: {
    success: boolean;
    error_code?: string | null;
    technical_reason?: string | null;
    verification?: Record<string, unknown> | null;
  },
) {
  await supabase.rpc("record_app_portal_integration_test_result", {
    p_connection_id: connectionId,
    p_success: payload.success,
    p_error_code: payload.error_code ?? null,
    p_customer_message_key: null,
    p_technical_reason: payload.technical_reason ?? null,
    p_verification: payload.verification ?? null,
  });
}

/**
 * Live connection health for Shopify / WooCommerce.
 * Decrypts vault material server-side; never accepts plaintext from client.
 */
export async function POST(request: Request) {
  try {
    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        { ok: false, success: false, error: "live_oauth_not_activated" },
        { status: 403, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, success: false, error: "Unauthorized" },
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
    const providerId = typeof body?.providerId === "string" ? body.providerId : "";
    if (!connectionId) {
      return NextResponse.json(
        { ok: false, success: false, error: "connection_required" },
        { status: 400, headers: NO_STORE },
      );
    }
    if (!(CIC_PROVIDER_IDS as readonly string[]).includes(providerId)) {
      return NextResponse.json(
        { ok: false, success: false, error: "provider_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const result = await runCicLiveHealth({
      supabase,
      providerId: providerId as CicProviderId,
      connectionId,
    });

    if (!result.ok) {
      await recordCicHealthResult(supabase, connectionId, {
        success: false,
        error_code: result.error,
        technical_reason: result.detail ?? result.error,
      });
      const operational = buildCicOperationalEvent({
        kind: "connector_failure",
        providerId:
          providerId === "shopify" || providerId === "woocommerce"
            ? providerId
            : "unknown",
        connectionId,
        organizationId: access.context.organization_id,
        reasonCode: result.error,
      });
      return NextResponse.json(
        {
          ok: false,
          success: false,
          error: result.error,
          detail: result.detail ?? null,
          evidence: result.evidence ?? "live",
          operational,
        },
        { status: 400, headers: NO_STORE },
      );
    }

    await recordCicHealthResult(supabase, connectionId, {
      success: true,
      verification: {
        evidence: "live",
        provider: providerId,
        detail: result.detail,
      },
    });

    const operational = buildCicOperationalEvent({
      kind: "connection_verified",
      providerId:
        providerId === "shopify" || providerId === "woocommerce"
          ? providerId
          : "unknown",
      connectionId: result.connectionId,
      organizationId: access.context.organization_id,
      reasonCode: "health_pass",
    });

    return NextResponse.json(
      {
        ok: true,
        success: true,
        evidence: "live",
        detail: result.detail,
        connection_id: result.connectionId,
        operational,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "[commerce-integrations/health]",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { ok: false, success: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
