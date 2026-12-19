/**
 * Platform Admin — decide public seller application status.
 * Core: decide_platform_public_seller_application (fail-closed until applied).
 * Emails via deliverGpSellerConfirmationEmail after successful Core write.
 */
import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import {
  deliverGpSellerConfirmationEmail,
  type GpSellerEmailKind,
} from "@/lib/growth-partner-signup/confirmation-email";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const STATUS_EMAIL_KIND: Partial<Record<string, GpSellerEmailKind>> = {
  approved: "application_approved",
  rejected: "application_rejected",
  needs_information: "needs_information",
  certification_required: "academy_onboarding",
};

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
    const reason = typeof body?.reason === "string" ? body.reason.trim() : null;
    const idempotencyKey =
      typeof body?.idempotency_key === "string" ? body.idempotency_key.trim() : null;

    if (!profileId || !status) {
      return NextResponse.json({ ok: false, error: "validation" }, { status: 400, headers: NO_STORE });
    }

    const { data, error } = await supabase.rpc("decide_platform_public_seller_application", {
      p_profile_id: profileId,
      p_status: status,
      p_reason: reason,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      const msg = (error.message || "").toLowerCase();
      if (msg.includes("does not exist") || msg.includes("could not find")) {
        return NextResponse.json(
          { ok: false, error: "core_not_applied", live: false },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: false, error: "decide_failed" },
        { status: 400, headers: NO_STORE },
      );
    }

    const row = asRecord(data);
    if (row.ok !== true) {
      return NextResponse.json(
        { ok: false, error: typeof row.reason === "string" ? row.reason : "decide_denied" },
        { status: 400, headers: NO_STORE },
      );
    }

    const emailDelivery: {
      attempted: boolean;
      outcome: string;
      kind: string | null;
      providerId?: string;
    } = { attempted: false, outcome: "not_attempted", kind: null };

    const emailKind = STATUS_EMAIL_KIND[status];
    const to = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
    const unchanged = row.unchanged === true;
    if (!unchanged && emailKind && to.includes("@")) {
      const ref =
        typeof row.application_reference === "string" ? row.application_reference : profileId;
      const { outcome, providerId } = await deliverGpSellerConfirmationEmail({
        kind: emailKind,
        to,
        locale: "en",
        vars: {
          name: typeof row.full_name === "string" ? row.full_name : null,
          recruitingCompany: "Aipify Group AS",
          applicationReference: ref,
          status: status === "approved" ? "approved" : status === "rejected" ? "rejected" : "pending",
          reason: reason,
        },
        idempotencyKey:
          idempotencyKey ||
          `gp-decide-${emailKind}-${profileId}-${status}`,
      });
      emailDelivery.attempted = true;
      emailDelivery.outcome = outcome;
      emailDelivery.kind = emailKind;
      if (providerId) emailDelivery.providerId = providerId;

      if (status === "approved") {
        const welcome = await deliverGpSellerConfirmationEmail({
          kind: "welcome_seller",
          to,
          locale: "en",
          vars: {
            name: typeof row.full_name === "string" ? row.full_name : null,
            recruitingCompany: "Aipify Group AS",
            applicationReference: ref,
            status: "approved",
          },
          idempotencyKey: `gp-decide-welcome-${profileId}`,
        });
        emailDelivery.outcome = welcome.outcome === "accepted" ? outcome : welcome.outcome;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        ...row,
        email_delivery: emailDelivery,
        email_ok: !emailDelivery.attempted || emailDelivery.outcome === "accepted",
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "decide_failed" }, { status: 500, headers: NO_STORE });
  }
}
