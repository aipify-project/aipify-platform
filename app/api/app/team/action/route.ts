import { NextResponse } from "next/server";
import {
  appPortalAccessDeniedResponse,
  appPortalRpcErrorResponse,
  requireReadyAppPortalContext,
} from "@/lib/tenant/app-portal-route-access";
import { TEAM_INVITE_ROLES } from "@/lib/app-portal/team/invite-transport";
import { createClient } from "@/lib/supabase/server";

type Body = {
  action?: "update_role" | "suspend" | "restore";
  userId?: string;
  role?: string;
};

/**
 * Team membership mutations via existing Core identity RPCs.
 * userId = public.users.id (= organization_users.user_id).
 * Invite/email not accepted here.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await requireReadyAppPortalContext(supabase);
    if (!access.ok) return access.response;

    const { data: canUpdate, error: permissionError } = await supabase.rpc(
      "has_organization_permission",
      { p_permission_key: "users.update" },
    );
    if (permissionError) {
      return appPortalRpcErrorResponse("[app/team/action]", permissionError.message);
    }
    if (!canUpdate) {
      return appPortalAccessDeniedResponse("permission_missing", "permission_missing");
    }

    const body = (await request.json()) as Body;
    const userId = body.userId?.trim();
    if (!userId) {
      return NextResponse.json({ error: "userId required", ok: false }, { status: 400 });
    }

    if (body.action === "update_role") {
      const role = (body.role ?? "").trim().toLowerCase();
      if (!TEAM_INVITE_ROLES.includes(role as (typeof TEAM_INVITE_ROLES)[number])) {
        return NextResponse.json({ error: "invalid_role", ok: false }, { status: 400 });
      }
      const { data, error } = await supabase.rpc("update_organization_user_role", {
        p_user_id: userId,
        p_role: role,
      });
      if (error) {
        return appPortalRpcErrorResponse("[app/team/action]", error.message);
      }
      return NextResponse.json({ ok: true, action: "update_role", result: data });
    }

    if (body.action === "suspend") {
      const { data, error } = await supabase.rpc("suspend_organization_user", {
        p_user_id: userId,
      });
      if (error) {
        const message = error.message ?? "";
        if (/last active owner/i.test(message)) {
          return NextResponse.json(
            { error: "last_owner_protected", ok: false, code: "last_owner_protected" },
            { status: 409 },
          );
        }
        return appPortalRpcErrorResponse("[app/team/action]", message);
      }
      return NextResponse.json({ ok: true, action: "suspend", result: data });
    }

    if (body.action === "restore") {
      const { data, error } = await supabase.rpc("restore_organization_user", {
        p_user_id: userId,
      });
      if (error) {
        const message = error.message ?? "";
        if (/function .* does not exist|could not find the function/i.test(message)) {
          return NextResponse.json(
            { error: "restore_unavailable", ok: false, found: false },
            { status: 503 },
          );
        }
        return appPortalRpcErrorResponse("[app/team/action]", message);
      }
      return NextResponse.json({ ok: true, action: "restore", result: data });
    }

    return NextResponse.json({ error: "unsupported_action", ok: false }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed team action";
    console.error("[app/team/action]", message);
    return NextResponse.json({ error: message, ok: false }, { status: 500 });
  }
}
