import { NextResponse } from "next/server";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { resolveCspPartnerMessagesScope } from "@/lib/certified-sales-partner/partner-scoped-read";
import { guardCspMessagesLedgerPlane } from "@/lib/certified-sales-partner/messages-plane-guard";
import { requirePartnersPortalApiAccess } from "@/lib/partners-portal/server-access";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Partner inbox — own messages only via Core RPC. */
export async function GET(request: Request) {
  try {
    const gate = await requirePartnersPortalApiAccess();
    if (!gate.ok) return gate.response;

    const url = new URL(request.url);
    const plane = guardCspMessagesLedgerPlane(url.searchParams.get("ledger_plane"));
    if (!plane.ok) {
      return NextResponse.json(
        { found: false, backend_ready: true, error: plane.error },
        { status: plane.status, headers: NO_STORE },
      );
    }

    const rawLimit = Number(url.searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
    const rawFolder = (url.searchParams.get("folder") ?? "").trim();
    const folder =
      rawFolder === "inbox" ||
      rawFolder === "sent" ||
      rawFolder === "archive" ||
      rawFolder === "trash"
        ? rawFolder
        : null;

    const result = await callCspRpc(gate.access.supabase, "csp_list_partner_messages", {
      p_limit: limit,
      ...(folder ? { p_folder: folder } : {}),
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    const payload = (result.data ?? { found: true, messages: [] }) as {
      found?: boolean;
      error?: string;
    };
    if (payload.found === false && payload.error === "partner_not_active") {
      return NextResponse.json(payload, { status: 403, headers: NO_STORE });
    }
    return NextResponse.json(payload, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "messages_load_failed" }, { status: 500, headers: NO_STORE });
  }
}

/**
 * Partner reply to Platform Admin.
 * `partner_id` is resolved from the session — never trusted from the client body.
 * Direction is fixed to `partner_to_admin`.
 */
export async function POST(request: Request) {
  try {
    const gate = await requirePartnersPortalApiAccess();
    if (!gate.ok) return gate.response;

    const scope = await resolveCspPartnerMessagesScope(gate.access.userId);
    if (!scope.ok) {
      if (scope.reason === "partner_not_active") {
        return NextResponse.json({ found: false, error: "partner_not_active" }, { status: 403, headers: NO_STORE });
      }
      if (scope.reason === "partner_not_found") {
        return NextResponse.json({ found: false, error: "partner_not_found" }, { status: 404, headers: NO_STORE });
      }
      return NextResponse.json({ error: "messages_send_failed" }, { status: 500, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as {
      body?: string;
      subject?: string;
      thread_id?: string;
      idempotency_key?: string;
      partner_id?: string;
      ledger_plane?: string;
    } | null;

    const plane = guardCspMessagesLedgerPlane(body?.ledger_plane);
    if (!plane.ok) {
      return NextResponse.json(
        { found: false, backend_ready: true, error: plane.error },
        { status: plane.status, headers: NO_STORE },
      );
    }

    // Reject client attempts to spoof another partner id.
    if (typeof body?.partner_id === "string" && body.partner_id.trim() && body.partner_id.trim() !== scope.partnerId) {
      return NextResponse.json({ found: false, error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const text = typeof body?.body === "string" ? body.body.trim() : "";
    const threadId = typeof body?.thread_id === "string" ? body.thread_id.trim() : "";
    if (!text || !threadId) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400, headers: NO_STORE });
    }

    const inbox = await callCspRpc(gate.access.supabase, "csp_list_partner_messages", {
      p_limit: 100,
    });
    if (!inbox.ready) {
      const closed = failClosedJson(inbox);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    const inboxRows = Array.isArray((inbox.data as { messages?: unknown } | null)?.messages)
      ? ((inbox.data as { messages: Array<{ thread_id?: unknown }> }).messages)
      : [];
    const ownsThread = inboxRows.some(
      (row) => typeof row.thread_id === "string" && row.thread_id === threadId,
    );
    if (!ownsThread) {
      return NextResponse.json({ found: false, error: "forbidden" }, { status: 403, headers: NO_STORE });
    }

    const result = await callCspRpc(gate.access.supabase, "csp_send_partner_message", {
      p_partner_id: scope.partnerId,
      p_direction: "partner_to_admin",
      p_body: text,
      p_subject: typeof body?.subject === "string" ? body.subject : null,
      p_thread_id: threadId,
      p_idempotency_key: typeof body?.idempotency_key === "string" ? body.idempotency_key : null,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    const payload = result.data as { found?: boolean; error?: string } | null;
    if (payload && payload.found === false && typeof payload.error === "string") {
      const status = payload.error === "forbidden" || payload.error === "partner_not_active" ? 403 : 400;
      return NextResponse.json(payload, { status, headers: NO_STORE });
    }
    return NextResponse.json(result.data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "messages_send_failed" }, { status: 500, headers: NO_STORE });
  }
}
