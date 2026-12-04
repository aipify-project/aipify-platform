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

/**
 * List seller memberships for the authenticated commercial program.
 * Read uses LIVE Core memberships; never invents sellers.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      return NextResponse.json({ error: "organization_required", ok: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", ok: false },
        { status: 403 },
      );
    }

    const programId = commercial.snapshot.program.programId;
    const listed = await listTenantCommercialSellerMemberships({
      organizationId,
      programId,
    });

    if (!listed) {
      return NextResponse.json({
        ok: true,
        program_id: programId,
        rows: [],
        counts: { active: 0, invited: 0, pendingApplication: 0, suspended: 0 },
        notice: "membership_read_unavailable",
        empty_verified: false,
      });
    }

    const url = new URL(request.url);
    const tab = url.searchParams.get("tab");
    let rows = listed.rows.filter((r) => r.role === "seller");
    if (tab === "active") rows = rows.filter((r) => r.status === "active");
    if (tab === "invitations") rows = rows.filter((r) => r.status === "invited");
    if (tab === "applications") {
      rows = rows.filter((r) => r.status === "pending_application");
    }
    if (tab === "suspended") rows = rows.filter((r) => r.status === "suspended");

    return NextResponse.json({
      ok: true,
      program_id: programId,
      rows,
      counts: listed.counts,
      max_active_sellers: commercial.snapshot.maxActiveSellers,
      // Authoritative capacity — snapshot only (Y10A role_seller_active_only).
      snapshot_active_seller_count: commercial.snapshot.activeSellerCount,
      capacity_source: "get_sales_partner_program_license_snapshot",
      empty_verified: true,
      notice: rows.length === 0 ? "empty" : "populated",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "sellers_list_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, ok: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
