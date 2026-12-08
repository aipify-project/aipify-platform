import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import {
  CIC_PROVIDER_IDS,
  getCicAdapter,
  type CicProviderId,
} from "@/lib/commerce-integration-center";
import { CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED } from "@/lib/commerce-integration-center/live-oauth-vault-gate";
import { runCicLiveCatalog } from "@/lib/commerce-integration-center/run-live-catalog";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Catalog browse — mock labeled OR live vault-bound fetch.
 * Live never falls back to mock.
 */
export async function POST(request: Request) {
  try {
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

    const organizationId = access.context.organization_id;
    if (!organizationId) {
      return NextResponse.json(
        { ok: false, error: "organization_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { ok: false, error: "commercial_license_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      providerId?: string;
      mode?: string;
      connectionId?: string;
      cursor?: string | null;
    } | null;

    const providerId = typeof body?.providerId === "string" ? body.providerId : "";
    if (!(CIC_PROVIDER_IDS as readonly string[]).includes(providerId)) {
      return NextResponse.json(
        { ok: false, error: "provider_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const mode = body?.mode === "live" ? "live" : "mock";
    const cursor =
      typeof body?.cursor === "string" && body.cursor.trim()
        ? body.cursor.trim()
        : null;

    if (mode === "mock") {
      const adapter = getCicAdapter(providerId as CicProviderId);
      if (!adapter) {
        return NextResponse.json(
          { ok: false, error: "adapter_unavailable" },
          { status: 400, headers: NO_STORE },
        );
      }
      const page = await adapter.listProducts({ cursor, mode: "mock" });
      return NextResponse.json(
        {
          ok: true,
          evidence: page.evidence,
          cursor: page.cursor,
          items: page.items,
        },
        { status: 200, headers: NO_STORE },
      );
    }

    if (!CIC_SHOPIFY_WOO_LIVE_OAUTH_VAULT_ACTIVATED) {
      return NextResponse.json(
        { ok: false, error: "live_import_requires_owner_yes_and_credentials" },
        { status: 403, headers: NO_STORE },
      );
    }

    const connectionId =
      typeof body?.connectionId === "string" ? body.connectionId.trim() : "";
    if (!connectionId) {
      return NextResponse.json(
        { ok: false, error: "live_import_requires_verified_connection" },
        { status: 403, headers: NO_STORE },
      );
    }

    const result = await runCicLiveCatalog({
      supabase,
      providerId: providerId as CicProviderId,
      connectionId,
      cursor,
    });

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: result.error,
          detail: result.detail ?? null,
          liveOAuth: true,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        evidence: result.page.evidence,
        cursor: result.page.cursor,
        items: result.page.items,
        connection_id: result.connectionId,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error(
      "[commerce-integrations/catalog]",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { ok: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
