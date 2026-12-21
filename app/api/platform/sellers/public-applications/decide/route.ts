/**
 * Platform Admin — decide a public seller application.
 * Core writer: decide_platform_public_seller_application.
 * Fail-closed until the protected writer is applied.
 * Decision mail is sent only after the Core transition commits.
 */
import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  isPublicSellerDecideStatus,
  publicSellerDecideRequiresReason,
} from "@/lib/platform/public-seller-application-review";
import { isPublicSellerProfileId } from "@/lib/platform/public-seller-application-detail";
import { createClient } from "@/lib/supabase/server";
import {
  promoteCanonicalCspAfterPublicApproval,
  reassertPublicSellerApprovalAfterCspPromote,
} from "@/lib/platform/public-seller-canonical-csp";
import { fetchPublicSellerApplicationDetail } from "@/lib/platform/public-seller-application-detail";
import { deliverPublicSellerDecisionEmail } from "@/lib/growth-partner-signup/decision-email";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const profileId = typeof body?.profile_id === "string" ? body.profile_id.trim() : "";
    const status = typeof body?.status === "string" ? body.status.trim().toLowerCase() : "";
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    const idempotencyKey =
      typeof body?.idempotency_key === "string" ? body.idempotency_key.trim() : "";

    if (!isPublicSellerProfileId(profileId) || !isPublicSellerDecideStatus(status)) {
      return NextResponse.json({ ok: false, error: "validation" }, { status: 400, headers: NO_STORE });
    }
    if (publicSellerDecideRequiresReason(status) && reason.length < 3) {
      return NextResponse.json({ ok: false, error: "reason_required" }, { status: 400, headers: NO_STORE });
    }

    const { data, error } = await supabase.rpc("decide_platform_public_seller_application", {
      p_profile_id: profileId,
      p_status: status,
      p_reason: reason || null,
      p_idempotency_key: idempotencyKey || null,
    });

    if (error) {
      const msg = (error.message || "").toLowerCase();
      if (msg.includes("does not exist") || msg.includes("could not find")) {
        return NextResponse.json(
          { ok: false, error: "decision_unavailable", live: false },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json({ ok: false, error: "decide_failed" }, { status: 400, headers: NO_STORE });
    }

    const row = asRecord(data);
    if (row.ok !== true) {
      return NextResponse.json(
        { ok: false, error: typeof row.reason === "string" ? row.reason : "decide_denied" },
        { status: 400, headers: NO_STORE },
      );
    }

    if ((row.partner_status ?? status) === "approved") {
      await promoteCanonicalCspAfterPublicApproval({ supabase, profileId });
      await reassertPublicSellerApprovalAfterCspPromote({
        supabase,
        profileId,
        idempotencyKey: idempotencyKey || null,
      });
    }

    const readback = await fetchPublicSellerApplicationDetail(profileId);
    const committedStatus =
      readback.kind === "found" && readback.detail.partnerStatus
        ? readback.detail.partnerStatus
        : typeof row.partner_status === "string"
          ? row.partner_status
          : status;

    const emailDelivery = await deliverPublicSellerDecisionEmail({
      profileId,
      status: committedStatus,
      previousStatus: typeof row.previous_status === "string" ? row.previous_status : null,
      unchanged: row.unchanged === true,
      idempotencyKey: idempotencyKey || null,
    });

    return NextResponse.json(
      {
        ok: true,
        unchanged: row.unchanged === true,
        profile_id: row.profile_id ?? profileId,
        partner_status: committedStatus,
        previous_status: row.previous_status ?? null,
        certification_status:
          readback.kind === "found"
            ? readback.detail.certificationStatus
            : (row.certification_status ?? null),
        application_reference: row.application_reference ?? null,
        email_delivery: emailDelivery,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "decide_failed" }, { status: 500, headers: NO_STORE });
  }
}
