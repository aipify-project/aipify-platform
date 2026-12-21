import { NextResponse } from "next/server";
import {
  isDatabaseExecutionError,
  requireOrganizationViewPermission,
  requireReadyAppPortalContext,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { listTenantCommercialSellerMemberships } from "@/lib/sales-partner-commercial-product/seller-membership-list";
import {
  mapApplicationRowsToEvents,
  mapInvitationMembershipsToEvents,
  mapMaterialRowsToEvents,
  mapSalesLinkRowsToEvents,
  mergeDashboardActivityEvents,
  type DashboardActivitySource,
} from "@/lib/sales-partner-commercial-product/dashboard-activity";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function rowsFromRpc(data: unknown): Record<string, unknown>[] {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const payload = data as { ok?: boolean; rows?: unknown; materials?: unknown };
  if (payload.ok === false) return [];
  const list = Array.isArray(payload.rows)
    ? payload.rows
    : Array.isArray(payload.materials)
      ? payload.materials
      : [];
  return list.filter((r): r is Record<string, unknown> => !!r && typeof r === "object");
}

/**
 * Activity feed from Agent 4 Core list contracts (applications, links, materials, invitations).
 * Conversion/settlement timeline waits on Sales Commission Center readers — not invented here.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ error: "unauthorized", ok: false }, { status: 401, headers: NO_STORE });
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
    if (!organizationId) {
      return NextResponse.json(
        { error: "organization_required", ok: false },
        { status: 403, headers: NO_STORE },
      );
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", ok: false },
        { status: 403, headers: NO_STORE },
      );
    }

    const sources: Record<DashboardActivitySource, "ok" | "unavailable" | "empty"> = {
      seller_applications: "unavailable",
      sales_links: "unavailable",
      materials: "unavailable",
      membership_invitations: "unavailable",
    };

    const groups: ReturnType<typeof mapApplicationRowsToEvents>[] = [];

    const apps = await supabase.rpc("list_sales_partner_seller_applications", {
      p_program_key: "tenant_commercial",
      p_status: null,
    });
    if (!apps.error) {
      const rows = rowsFromRpc(apps.data);
      sources.seller_applications = rows.length ? "ok" : "empty";
      groups.push(mapApplicationRowsToEvents(rows));
    }

    const links = await supabase.rpc("list_sales_partner_merchant_sales_links", {
      p_program_key: "tenant_commercial",
    });
    if (!links.error) {
      const rows = rowsFromRpc(links.data);
      sources.sales_links = rows.length ? "ok" : "empty";
      groups.push(mapSalesLinkRowsToEvents(rows));
    }

    const materials = await supabase.rpc("list_sales_partner_merchant_materials", {
      p_program_key: "tenant_commercial",
      p_include_drafts: true,
    });
    if (!materials.error) {
      const rows = rowsFromRpc(materials.data);
      sources.materials = rows.length ? "ok" : "empty";
      groups.push(mapMaterialRowsToEvents(rows));
    }

    const listed = await listTenantCommercialSellerMemberships({
      organizationId,
      programId: commercial.snapshot.program.programId,
    });
    if (listed) {
      const inviteRows = listed.rows.filter((r) => r.status === "invited") as unknown as Record<
        string,
        unknown
      >[];
      sources.membership_invitations = inviteRows.length ? "ok" : "empty";
      groups.push(mapInvitationMembershipsToEvents(inviteRows));
    }

    const anyOk = Object.values(sources).some((s) => s === "ok" || s === "empty");
    if (!anyOk) {
      return NextResponse.json(
        {
          ok: false,
          reason: "activity_sources_unavailable",
          empty_verified: false,
          sources,
          events: [],
          notice: "conversion_timeline_awaits_sales_commission_center",
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const events = mergeDashboardActivityEvents(groups);
    return NextResponse.json(
      {
        ok: true,
        events,
        empty_verified: events.length === 0,
        sources,
        notice:
          events.length === 0
            ? "activity_empty_verified"
            : "activity_from_core_list_contracts",
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "activity_load_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "activity_load_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
