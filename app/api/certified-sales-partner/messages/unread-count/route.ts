import { NextResponse } from "next/server";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Lightweight partner unread count — never loads full message bodies.
 * Fail-closed when RPC is missing or partner inactive. Does not invent 0 on error.
 */
export async function GET() {
  try {
    const gate = await requirePartnersPortalApiAccess();
    if (!gate.ok) return gate.response;

    const result = await callCspRpc(gate.access.supabase, "csp_partner_message_unread_count", {});
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }

    const data = (result.data ?? {}) as Record<string, unknown>;
    if (data.found === false) {
      const error = typeof data.error === "string" ? data.error : "unread_unavailable";
      const status =
        error === "unauthorized"
          ? 401
          : error === "partner_not_active"
            ? 403
            : error === "partner_not_found"
              ? 404
              : 400;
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
      {
        found: true,
        backend_ready: true,
        unread_count: Math.floor(count),
        partner_id: typeof data.partner_id === "string" ? data.partner_id : undefined,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json(
      { found: false, backend_ready: false, error: "unread_count_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
