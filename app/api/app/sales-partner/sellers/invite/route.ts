import { NextResponse } from "next/server";
import { randomBytes, createHash } from "node:crypto";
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
import { assertSalesPartnerEmailTransportClosed } from "@/lib/sales-partner-commercial-product/email-outbox-contract";

function isMissingRpc(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("could not find the function") ||
    m.includes("function public.create_sales_partner_seller_invitation") ||
    m.includes("schema cache") ||
    m.includes("does not exist")
  );
}

/**
 * Seller invitation — persists via Core writer when applied; email delivery stays closed
 * until separate transport YES. Never invents membership or claims delivery without evidence.
 */
export async function POST(request: Request) {
  try {
    assertSalesPartnerEmailTransportClosed();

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

    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      full_name?: unknown;
      personal_message?: unknown;
      idempotency_key?: unknown;
    } | null;

    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || !email.includes("@") || email.length > 320) {
      return NextResponse.json(
        { error: "invalid_email", persisted: false, delivered: false },
        { status: 400 },
      );
    }

    const fullName =
      typeof body?.full_name === "string" ? body.full_name.trim().slice(0, 120) : "";
    const personalMessage =
      typeof body?.personal_message === "string"
        ? body.personal_message.trim().slice(0, 500)
        : "";
    const idempotencyKey =
      typeof body?.idempotency_key === "string" && body.idempotency_key.trim()
        ? body.idempotency_key.trim().slice(0, 128)
        : `invite:${organizationId}:${email}:${Date.now()}`;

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

    // Raw token is minted here and hashed for Core. Transport YES will enqueue email
    // with a freshly minted token via resend; closed transport never returns or logs it.
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    void rawToken;

    const { data, error } = await supabase.rpc("create_sales_partner_seller_invitation", {
      p_email: email,
      p_full_name: fullName || null,
      p_personal_message: personalMessage || null,
      p_token_hash: tokenHash,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      if (isMissingRpc(error.message)) {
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
      }
      console.error("[sales-partner/sellers/invite]", error.message);
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          delivered: false,
          notice: "seller_invite_core_writer_pending",
          error: error.message,
        },
        { status: 503 },
      );
    }

    const payload = data as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      invitation_id?: string;
      expires_at?: string;
      duplicate?: boolean;
    } | null;

    if (!payload?.ok || !payload?.persisted) {
      const reason = payload?.reason ?? "invite_not_persisted";
      if (reason === "capacity_reached") {
        return NextResponse.json(
          {
            ok: false,
            persisted: false,
            delivered: false,
            error: "capacity_reached",
            active_seller_count: active,
            max_active_sellers: max,
          },
          { status: 409 },
        );
      }
      if (reason === "duplicate_pending_invitation" || reason === "terms_gate_blocked") {
        return NextResponse.json(
          {
            ok: false,
            persisted: false,
            delivered: false,
            error: reason,
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        {
          ok: false,
          persisted: false,
          delivered: false,
          notice: "seller_invite_writer_not_activated",
          error: reason,
        },
        { status: 423 },
      );
    }

    // Transport intentionally closed — record only; never return raw token after persist.
    return NextResponse.json({
      ok: true,
      persisted: true,
      delivered: false,
      invitation_id: payload.invitation_id ?? null,
      expires_at: payload.expires_at ?? null,
      duplicate: Boolean(payload.duplicate),
      notice: "invitation_recorded_transport_closed",
      program_id: programId,
      active_seller_count: active,
      max_active_sellers: max,
    });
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
