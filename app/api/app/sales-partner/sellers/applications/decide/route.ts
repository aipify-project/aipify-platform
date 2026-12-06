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
import {
  SELLER_APPLICATION_WRITES_ACTIVATED,
  SELLER_SEAT_ACTIVATION_ACTIVATED,
} from "@/lib/sales-partner-commercial-product/seller-membership-list";

/**
 * Approve or decline a merchant seller application via Core
 * `decide_sales_partner_seller_application`. Fail-closed until writer flag YES.
 * Approve may additionally activate a seat when seat activation is authorized.
 * Feature owner: CUSTOMER APP (Agent 2 UI lifecycle) — Core writer remains Agent 4.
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
      return NextResponse.json({ error: "organization_required", ok: false }, { status: 403 });
    }

    const commercial = await readTenantCommercialLicenseForOwner(organizationId);
    if (!commercial.ready || !commercial.mayOperate) {
      return NextResponse.json(
        { error: "commercial_license_required", ok: false },
        { status: 403 },
      );
    }

    const body = (await request.json().catch(() => null)) as {
      applicationId?: unknown;
      decision?: unknown;
      confirmation?: unknown;
      sellerUserId?: unknown;
      idempotencyKey?: unknown;
    } | null;

    const applicationId =
      typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    const decisionRaw =
      typeof body?.decision === "string" ? body.decision.trim().toLowerCase() : "";
    const decision =
      decisionRaw === "approved" || decisionRaw === "approve"
        ? "approved"
        : decisionRaw === "declined" || decisionRaw === "reject" || decisionRaw === "rejected"
          ? "declined"
          : null;
    const confirmation = body?.confirmation === true;
    const sellerUserId =
      typeof body?.sellerUserId === "string" ? body.sellerUserId.trim() : "";
    const idempotencyKey =
      typeof body?.idempotencyKey === "string" && body.idempotencyKey.trim()
        ? body.idempotencyKey.trim()
        : crypto.randomUUID();

    if (!applicationId) {
      return NextResponse.json({ ok: false, error: "application_id_required" }, { status: 400 });
    }
    if (!decision) {
      return NextResponse.json({ ok: false, error: "invalid_decision" }, { status: 400 });
    }
    if (!confirmation) {
      return NextResponse.json({ ok: false, error: "confirmation_required" }, { status: 400 });
    }

    if (!SELLER_APPLICATION_WRITES_ACTIVATED) {
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "seller_application_writer_not_activated",
        decision,
        writesActivated: false,
      });
    }

    if (decision === "approved") {
      const programId = commercial.snapshot.program.programId;
      const membership = await readTenantCommercialMembershipSummary({
        organizationId,
        programId,
        maxActiveSellers: commercial.snapshot.maxActiveSellers,
      });
      const max = commercial.snapshot.maxActiveSellers;
      const active = membership?.activeSellerCount ?? commercial.snapshot.activeSellerCount ?? 0;
      if (typeof max === "number" && active >= max) {
        return NextResponse.json(
          {
            ok: false,
            persisted: false,
            error: "capacity_reached",
            active_seller_count: active,
            max_active_sellers: max,
          },
          { status: 409 },
        );
      }
    }

    const { data, error } = await supabase.rpc("decide_sales_partner_seller_application", {
      p_application_id: applicationId,
      p_decision: decision,
      p_confirmation: true,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      console.error("[sales-partner/sellers/applications/decide]", error.message);
      return NextResponse.json({
        ok: false,
        persisted: false,
        notice: "seller_application_core_writer_pending",
        error: error.message,
      });
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      application?: { id?: string; status?: string };
    } | null;

    let seatActivated = false;
    let seatNotice: string | null = null;
    if (
      decision === "approved" &&
      payload?.ok &&
      payload?.persisted &&
      sellerUserId &&
      SELLER_SEAT_ACTIVATION_ACTIVATED
    ) {
      const { data: capacity, error: capacityError } = await supabase.rpc(
        "assert_sales_partner_seller_capacity",
        { p_program_id: commercial.snapshot.program.programId },
      );
      if (capacityError || (capacity as { ok?: boolean } | null)?.ok === false) {
        seatNotice = "capacity_assert_failed";
      } else {
        const { data: seat, error: seatError } = await supabase.rpc(
          "activate_sales_partner_seller_seat",
          {
            p_program_id: commercial.snapshot.program.programId,
            p_seller_user_id: sellerUserId,
            p_role: "seller",
          },
        );
        if (seatError) {
          seatNotice = "seat_activation_failed";
        } else {
          seatActivated = Boolean((seat as { ok?: boolean } | null)?.ok);
          if (!seatActivated) seatNotice = "seat_activation_not_persisted";
        }
      }
    } else if (decision === "approved" && sellerUserId && !SELLER_SEAT_ACTIVATION_ACTIVATED) {
      seatNotice = "seller_seat_activation_not_activated";
    }

    return NextResponse.json({
      ok: Boolean(payload?.ok),
      persisted: Boolean(payload?.persisted),
      decision,
      reason: payload?.reason,
      application: payload?.application ?? null,
      seatActivated,
      seatNotice,
      writesActivated: true,
      result: data,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "application_decide_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { error: message, access_state, ok: false, persisted: false },
      { status: rpcErrorStatus(message, access_state) },
    );
  }
}
