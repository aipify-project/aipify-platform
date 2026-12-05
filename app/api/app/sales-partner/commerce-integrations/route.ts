import { NextResponse } from "next/server";
import {
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { listCicAdapterStatuses } from "@/lib/commerce-integration-center/adapter-status";
import { emptyCicConnectionKpis } from "@/lib/commerce-integration-center";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Commerce Integration Center read surface.
 * Connections stay empty until Staging RPCs are authorized (tables exist; no direct grants).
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

    return NextResponse.json(
      {
        ok: true,
        connections: [],
        kpis: emptyCicConnectionKpis(),
        adapters: listCicAdapterStatuses(),
        persistence: {
          schema: "staging_applied_or_candidate",
          rpc: "pending_owner_yes",
          empty_verified: true,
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
