import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform Support operator inbox projection (Core list RPC).
 * Fail-closed when RPC missing. Recipient isolation enforced in Core.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const url = new URL(request.url);
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : 50;

    const { data, error } = await supabase.rpc("list_platform_support_operator_notifications", {
      p_limit: Number.isFinite(limit) ? limit : 50,
    });

    if (error) {
      const message = error.message ?? "";
      if (/access denied|Platform portal access denied/i.test(message)) {
        return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403, headers: NO_STORE });
      }
      if (/could not find|does not exist|function .* does not exist/i.test(message)) {
        return NextResponse.json(
          { ok: false, code: "rpc_unavailable", items: [], unread_count: null },
          { status: 503, headers: NO_STORE },
        );
      }
      return NextResponse.json({ error: "Unable to load notifications", code: "unknown" }, { status: 500, headers: NO_STORE });
    }

    const row =
      data && typeof data === "object" && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : null;

    return NextResponse.json(
      {
        ok: row?.ok === true,
        items: Array.isArray(row?.items) ? row.items : [],
        unread_count: typeof row?.unread_count === "number" ? row.unread_count : null,
        locale_note: typeof row?.locale_note === "string" ? row.locale_note : null,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Unable to load notifications", code: "unknown" }, { status: 500, headers: NO_STORE });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as {
      action?: string;
      notification_id?: string;
      limit?: number;
    } | null;

    const action =
      body?.action === "archive"
        ? "archive"
        : body?.action === "reconcile"
          ? "reconcile"
          : "mark_read";

    if (action === "reconcile") {
      const limit =
        typeof body?.limit === "number" && Number.isFinite(body.limit) ? body.limit : 20;
      const { data, error } = await supabase.rpc("reconcile_platform_support_notify_diagnostics", {
        p_limit: limit,
      });
      if (error) {
        const message = error.message ?? "";
        if (/access denied|Platform portal access denied/i.test(message)) {
          return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403, headers: NO_STORE });
        }
        if (/could not find|does not exist|function .* does not exist/i.test(message)) {
          return NextResponse.json({ ok: false, code: "rpc_unavailable" }, { status: 503, headers: NO_STORE });
        }
        return NextResponse.json({ error: "Unable to reconcile notifications", code: "unknown" }, { status: 500, headers: NO_STORE });
      }
      return NextResponse.json(
        data && typeof data === "object" ? data : { ok: true },
        { headers: NO_STORE },
      );
    }

    const id = typeof body?.notification_id === "string" ? body.notification_id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "invalid_argument", code: "validation" }, { status: 400, headers: NO_STORE });
    }

    const rpc =
      action === "archive"
        ? "archive_platform_support_operator_notification"
        : "mark_platform_support_operator_notification_read";

    const { data, error } = await supabase.rpc(rpc, { p_notification_id: id });
    if (error) {
      const message = error.message ?? "";
      if (/access denied|Platform portal access denied/i.test(message)) {
        return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403, headers: NO_STORE });
      }
      if (/could not find|does not exist|function .* does not exist/i.test(message)) {
        return NextResponse.json({ ok: false, code: "rpc_unavailable" }, { status: 503, headers: NO_STORE });
      }
      return NextResponse.json({ error: "Unable to update notification", code: "unknown" }, { status: 500, headers: NO_STORE });
    }

    return NextResponse.json(
      data && typeof data === "object" ? data : { ok: true },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Unable to update notification", code: "unknown" }, { status: 500, headers: NO_STORE });
  }
}
