import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Lightweight Platform Admin unread partner→admin count.
 * Never invents 0 when RPC is missing. Never loads full message bodies.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const result = await callCspRpc(supabase, "csp_platform_partner_message_unread_count", {});
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }

    const data = (result.data ?? {}) as Record<string, unknown>;
    if (data.found === false) {
      const error = typeof data.error === "string" ? data.error : "unread_unavailable";
      const status = error === "unauthorized" ? 401 : error === "forbidden" ? 403 : 400;
      return NextResponse.json(
        { found: false, backend_ready: true, error },
        { status, headers: NO_STORE },
      );
    }

    const count = Number(data.unread_count);
    if (!Number.isFinite(count) || count < 0) {
      return NextResponse.json(
        { found: false, backend_ready: true, error: "invalid_unread_payload" },
        { status: 500, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { found: true, backend_ready: true, unread_count: Math.floor(count), scope: "platform_admin" },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { found: false, backend_ready: false, error: "unread_count_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
