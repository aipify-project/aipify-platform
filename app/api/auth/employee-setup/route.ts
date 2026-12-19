import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { inviteeEmailMatchesSession } from "@/lib/sales-partner-commercial-product/invite-email-bind";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function hashSetupToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 16 || token.length > 128) {
      return NextResponse.json({ ok: false, error: "invalid_token" }, { status: 400, headers: NO_STORE });
    }

    const tokenHash = hashSetupToken(token);
    let invitation: { email?: string | null; status?: string | null } | null = null;
    try {
      const admin = createServiceRoleClient();
      const { data } = await admin
        .from("organization_employee_invitations")
        .select("email, status")
        .eq("setup_token_hash", tokenHash)
        .maybeSingle();
      invitation = data;
    } catch {
      return NextResponse.json(
        { ok: false, error: "setup_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }

    if (!invitation) {
      return NextResponse.json({ ok: false, error: "invitation_not_found" }, { status: 404, headers: NO_STORE });
    }
    if (invitation.status !== "pending") {
      return NextResponse.json({ ok: false, error: "invitation_not_pending" }, { status: 409, headers: NO_STORE });
    }
    if (
      !inviteeEmailMatchesSession({
        inviteeEmail: invitation.email,
        sessionEmail: user.email,
        emailConfirmedAt: user.email_confirmed_at,
      })
    ) {
      return NextResponse.json({ ok: false, error: "email_mismatch" }, { status: 403, headers: NO_STORE });
    }

    const { data, error } = await supabase.rpc("accept_organization_employee_invitation", {
      p_token_hash: tokenHash,
    });
    if (error) {
      const missing = error.message.toLowerCase().includes("does not exist");
      return NextResponse.json(
        { ok: false, error: missing ? "setup_not_activated" : "setup_failed" },
        { status: missing ? 423 : 503, headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as { ok?: boolean; reason?: string; organization_id?: string };
    if (!payload.ok) {
      return NextResponse.json(
        { ok: false, error: payload.reason ?? "setup_failed" },
        { status: 409, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { ok: true, organizationId: payload.organization_id ?? null },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ ok: false, error: "setup_failed" }, { status: 500, headers: NO_STORE });
  }
}
