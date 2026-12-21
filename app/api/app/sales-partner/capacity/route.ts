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
import { ACTIVE_SELLER_CAPACITY_DEFINITION } from "@/lib/sales-partner-commercial-product/active-seller-capacity";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Authoritative seller capacity for APP dashboard KPIs.
 * active / max come only from get_sales_partner_program_license_snapshot (via service-role read).
 * Pending invitations are membership metadata — not a parallel seat formula.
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
    if (!commercial.ready) {
      return NextResponse.json(
        {
          ok: false,
          error: commercial.reason,
          source: ACTIVE_SELLER_CAPACITY_DEFINITION.coreRpcSnapshot,
          empty_verified: false,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const snapshot = commercial.snapshot;
    let pendingInvitationCount: number | null = null;
    let waitlistCount: number | null = null;
    let pendingApplicationCount: number | null = null;
    const listed = await listTenantCommercialSellerMemberships({
      organizationId,
      programId: snapshot.program.programId,
    });
    if (listed) {
      pendingInvitationCount = listed.counts.invited;
      waitlistCount = listed.counts.waitlist;
      pendingApplicationCount = listed.counts.pendingApplication;
    }

    const max = snapshot.maxActiveSellers;
    const active = snapshot.activeSellerCount;
    const available =
      typeof max === "number" ? Math.max(0, max - active) : null;

    return NextResponse.json(
      {
        ok: true,
        source: ACTIVE_SELLER_CAPACITY_DEFINITION.coreRpcSnapshot,
        definition: ACTIVE_SELLER_CAPACITY_DEFINITION.version,
        may_operate: commercial.mayOperate,
        license_level_key: snapshot.licenseLevelKey,
        max_active_sellers: max,
        active_seller_count: active,
        available_seats: available,
        pending_invitation_count: pendingInvitationCount,
        waitlist_count: waitlistCount,
        pending_application_count: pendingApplicationCount,
        empty_verified: true,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "capacity_read_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "capacity_read_failed", access_state, ok: false },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
