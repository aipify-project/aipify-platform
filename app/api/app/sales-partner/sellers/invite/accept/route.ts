import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import {
  isDatabaseExecutionError,
  rpcErrorStatus,
} from "@/lib/tenant/app-portal-route-access";
import { classifyAppPortalError } from "@/lib/tenant/resolve-app-organization-context";
import { inviteeEmailMatchesSession } from "@/lib/sales-partner-commercial-product/invite-email-bind";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function isMissingRpc(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("could not find the function") ||
    m.includes("function public.accept_sales_partner_seller_invitation") ||
    m.includes("schema cache") ||
    m.includes("does not exist")
  );
}

/**
 * Accept a seller invitation with the one-time raw token from the invite link.
 * Hashes the token server-side; never stores or returns the raw token.
 * Auth-only gate: invitees may not yet belong to an organisation.
 * Fail-closed until invite writer SQL is applied on the target Core.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthenticatedUserFromSession(supabase);
    if (!user) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "unauthorized" },
        { status: 401, headers: NO_STORE },
      );
    }

    const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 16 || token.length > 256) {
      return NextResponse.json(
        { ok: false, persisted: false, error: "invalid_token" },
        { status: 400, headers: NO_STORE },
      );
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    try {
      const admin = createServiceRoleClient();
      const { data: invitation } = await admin
        .from("sales_partner_seller_invitations")
        .select("invitee_email, status")
        .eq("token_hash", tokenHash)
        .maybeSingle();
      if (!invitation) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "invitation_not_found" },
          { status: 409, headers: NO_STORE },
        );
      }
      if (
        !inviteeEmailMatchesSession({
          inviteeEmail: typeof invitation.invitee_email === "string" ? invitation.invitee_email : null,
          sessionEmail: user.email,
          emailConfirmedAt: user.email_confirmed_at,
        })
      ) {
        return NextResponse.json(
          { ok: false, persisted: false, error: "email_mismatch" },
          { status: 403, headers: NO_STORE },
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, persisted: false, error: "invite_lookup_unavailable" },
        { status: 503, headers: NO_STORE },
      );
    }

    const { data, error } = await supabase.rpc("accept_sales_partner_seller_invitation", {
      p_token_hash: tokenHash,
    });

    if (error) {
      if (isMissingRpc(error.message)) {
        return NextResponse.json(
          {
            ok: false,
            persisted: false,
            notice: "seller_invite_writer_not_activated",
            error: "seller_invite_writer_not_activated",
          },
          { status: 423, headers: NO_STORE },
        );
      }
      return NextResponse.json(
        { ok: false, persisted: false, error: "seller_invite_accept_failed" },
        { status: 503, headers: NO_STORE },
      );
    }

    const payload = (data ?? {}) as {
      ok?: boolean;
      persisted?: boolean;
      reason?: string;
      invitation_id?: string;
      membership_id?: string;
      program_id?: string;
      status?: string;
      membership_status?: string;
      waitlisted?: boolean;
      duplicate?: boolean;
    };

    if (!payload.ok) {
      const reason = payload.reason ?? "accept_failed";
      const status =
        reason === "invitation_expired" ||
        reason === "invitation_revoked" ||
        reason === "invitation_not_found" ||
        reason === "capacity_reached"
          ? 409
          : reason === "email_mismatch"
            ? 403
            : 400;
      return NextResponse.json(
        { ok: false, persisted: false, error: reason },
        { status, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        persisted: payload.persisted === true,
        duplicate: Boolean(payload.duplicate),
        invitation_id: payload.invitation_id ?? null,
        membership_id: payload.membership_id ?? null,
        program_id: payload.program_id ?? null,
        status: payload.status ?? "accepted",
        membership_status: payload.membership_status ?? null,
        waitlisted: payload.waitlisted === true || payload.membership_status === "waitlist",
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "invite_accept_failed";
    const access_state = isDatabaseExecutionError(message)
      ? "database_execution_error"
      : classifyAppPortalError(message);
    return NextResponse.json(
      { ok: false, persisted: false, error: "seller_invite_accept_failed", access_state },
      { status: rpcErrorStatus(message, access_state), headers: NO_STORE },
    );
  }
}
