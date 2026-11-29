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
import { readTenantCommercialMembershipSummary } from "@/lib/sales-partner-commercial-product/tenant-membership-summary";

/**
 * Seller invitation — fail-closed until Core invite writer + transport YES.
 * Never labels a recorded invitation as sent. Never sends email from this route today.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
      return NextResponse.json({ error: "organization_required", persisted: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", persisted: false, delivered: false },
        { status: 403 },
      );
    }

    const programId = commercial.snapshot.program.programId;
    const membership = await readTenantCommercialMembershipSummary({
      organizationId,
      programId,
      maxActiveSellers: commercial.snapshot.maxActiveSellers,
    });

    const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@") || email.length > 320) {
      return NextResponse.json(
        { error: "invalid_email", persisted: false, delivered: false },
        { status: 400 },
      );
    }

    const max = commercial.snapshot.maxActiveSellers;
    const active = membership?.activeSellerCount ?? 0;
    if (typeof max === "number" && active >= max) {
      return NextResponse.json(
        {
          error: "capacity_reached",
          persisted: false,
          delivered: false,
          active_seller_count: active,
          max_active_sellers: max,
        },
        { status: 409 },
      );
    }

    // Invitation writer + transport not activated — do not invent membership or send mail.
    return NextResponse.json(
      {
        ok: false,
        persisted: false,
        delivered: false,
        notice: "seller_invite_writer_not_activated",
        program_id: programId,
        active_seller_count: active,
        max_active_sellers: max,
      },
      { status: 423 },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "invite_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, persisted: false, delivered: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
