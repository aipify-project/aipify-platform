import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { listCicAdapterStatuses } from "@/lib/commerce-integration-center/adapter-status";
import { emptyCicConnectionKpis } from "@/lib/commerce-integration-center";
import { prepareCicAuthorizeFlow } from "@/lib/commerce-integration-center/authorize-prep";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Commerce Integration Center read surface.
 * Uses list_commerce_integration_connections when Core RPC is available.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized", ok: false },
        { status: 401, headers: NO_STORE },
      );
    }

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const permission = await requireOrganizationViewPermission(
      supabase,
      "settings.view",
      "settings.manage",
    );
    if (!permission.ok) return permission.response;

    const organizationId = access.context.organization_id;
    let connections: unknown[] = [];
    let rpcStatus: "ok" | "unavailable" | "error" = "unavailable";
    let emptyVerified = true;

    if (organizationId) {
      const commercial = await readTenantCommercialLicenseForOwner(organizationId);
      const programId = commercial.ready ? commercial.snapshot.program.programId : null;
      if (programId) {
        const { data, error } = await supabase.rpc("list_commerce_integration_connections", {
          p_program_id: programId,
        });
        if (error) {
          rpcStatus = "error";
        } else {
          rpcStatus = "ok";
          connections = Array.isArray(data) ? data : [];
          emptyVerified = connections.length === 0;
        }
      }
    }

    return NextResponse.json(
      {
        ok: true,
        connections,
        kpis: emptyCicConnectionKpis(),
        adapters: listCicAdapterStatuses(),
        authorizePrep: {
          shopify: prepareCicAuthorizeFlow("shopify"),
          woocommerce: prepareCicAuthorizeFlow("woocommerce"),
        },
        persistence: {
          schema: "applied",
          rpc: rpcStatus,
          empty_verified: emptyVerified,
        },
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    console.error("[commerce-integrations]", error);
    return NextResponse.json(
      { ok: false, error: "unexpected_error" },
      { status: 500, headers: NO_STORE },
    );
  }
}
