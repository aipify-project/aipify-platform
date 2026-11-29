import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc, failClosedJson } from "@/lib/certified-sales-partner";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const FOLDERS = new Set(["inbox", "sent", "archive", "trash"]);

/** Platform Admin per-user folder move — never hard-deletes counterpart history. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const body = (await request.json().catch(() => null)) as {
      message_ids?: unknown;
      folder?: unknown;
      restore?: unknown;
    } | null;

    const folder = typeof body?.folder === "string" ? body.folder.trim() : "";
    if (!FOLDERS.has(folder)) {
      return NextResponse.json(
        { found: false, backend_ready: true, error: "invalid_folder" },
        { status: 400, headers: NO_STORE },
      );
    }

    const rawIds = Array.isArray(body?.message_ids) ? body.message_ids : [];
    const messageIds = rawIds
      .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      .map((id) => id.trim())
      .slice(0, 100);
    if (messageIds.length === 0) {
      return NextResponse.json(
        { found: false, backend_ready: true, error: "message_ids_required" },
        { status: 400, headers: NO_STORE },
      );
    }

    const rpcName =
      body?.restore === true ? "csp_restore_partner_message_folder" : "csp_set_partner_message_folder";
    const result = await callCspRpc(supabase, rpcName, {
      p_message_ids: messageIds,
      p_folder: folder,
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status, headers: NO_STORE });
    }
    return NextResponse.json(result.data ?? { found: true }, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { found: false, backend_ready: false, error: "folder_update_failed" },
      { status: 500, headers: NO_STORE },
    );
  }
}
