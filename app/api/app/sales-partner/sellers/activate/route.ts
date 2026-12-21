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
import { SELLER_SEAT_ACTIVATION_ACTIVATED } from "@/lib/sales-partner-commercial-product/seller-membership-list";

/**
 * Approve/activate a seller seat via LIVE Core `activate_sales_partner_seller_seat`
 * after capacity assert. Fail-closed until APP activation flag YES.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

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
      return NextResponse.json({ error: "organization_required", activated: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", activated: false },
        { status: 403 },
      );
    }

    const programId = commercial.snapshot.program.programId;
    const membership = await readTenantCommercialMembershipSummary({
      organizationId,
      programId,
      maxActiveSellers: commercial.snapshot.maxActiveSellers,
    });

    const body = (await request.json().catch(() => null)) as {
      sellerUserId?: unknown;
      role?: unknown;
    } | null;
    const sellerUserId =
      typeof body?.sellerUserId === "string" ? body.sellerUserId.trim() : "";
    const role = typeof body?.role === "string" ? body.role.trim() : "seller";

    if (!sellerUserId) {
      return NextResponse.json(
        { error: "seller_user_id_required", activated: false },
        { status: 400 },
      );
    }
    if (role !== "seller") {
      return NextResponse.json({ error: "role_must_be_seller", activated: false }, { status: 400 });
    }

    const max = commercial.snapshot.maxActiveSellers;
    const active = membership?.activeSellerCount ?? 0;
    if (typeof max === "number" && active >= max) {
      return NextResponse.json(
        {
          error: "capacity_reached",
          activated: false,
          active_seller_count: active,
          max_active_sellers: max,
        },
        { status: 409 },
      );
    }

    if (!SELLER_SEAT_ACTIVATION_ACTIVATED) {
      return NextResponse.json({
        activated: false,
        notice: "seller_seat_activation_not_activated",
        program_id: programId,
        active_seller_count: active,
        max_active_sellers: max,
      });
    }

    const { data: capacity, error: capacityError } = await supabase.rpc(
      "assert_sales_partner_seller_capacity",
      { p_program_id: programId },
    );
    if (capacityError) {
      return NextResponse.json(
        { activated: false, error: "seller_capacity_unavailable" },
        { status: 503 },
      );
    }

    const { data, error } = await supabase.rpc("activate_sales_partner_seller_seat", {
      p_program_id: programId,
      p_seller_user_id: sellerUserId,
      p_role: "seller",
    });

    if (error) {
      return NextResponse.json(
        { activated: false, error: "seller_activate_failed", capacity },
        { status: 503 },
      );
    }

    return NextResponse.json({
      activated: true,
      program_id: programId,
      result: data,
      capacity,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "activate_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: "seller_activate_failed", access_state, activated: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
