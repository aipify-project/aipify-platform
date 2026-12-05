import { NextRequest, NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { parseGlobalAnnouncementCenter } from "@/lib/global-announcements";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const params = request.nextUrl.searchParams;
    const filters = {
      category: params.get("category") ?? undefined,
      audience: params.get("audience") ?? undefined,
      status: params.get("status") ?? undefined,
      country: params.get("country") ?? undefined,
      language: params.get("language") ?? undefined,
      plan: params.get("plan") ?? undefined,
    };

    const { data, error } = await supabase.rpc("get_global_announcement_center", {
      p_filters: filters,
    });
    if (error) {
      const missing =
        /function .*get_global_announcement_center|does not exist|schema cache/i.test(
          error.message,
        );
      // STABLE read RPC that still INSERT/UPDATEs → Postgres rejects non-volatile writes.
      const readWriteBlocked =
        /cannot execute (INSERT|UPDATE|DELETE).*non-volatile|is not allowed in a non-volatile function|STABLE functions? cannot/i.test(
          error.message,
        );
      return NextResponse.json(
        {
          error: missing
            ? "announcement_center_not_provisioned"
            : readWriteBlocked
              ? "announcement_center_read_rpc_write_blocked"
              : error.message,
          code: missing
            ? "not_provisioned"
            : readWriteBlocked
              ? "read_rpc_write_blocked"
              : "rpc_error",
        },
        {
          status: missing || readWriteBlocked ? 503 : 400,
          headers: NO_STORE,
        },
      );
    }

    const parsed = parseGlobalAnnouncementCenter(data);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid response" }, { status: 500, headers: NO_STORE });
    }

    return NextResponse.json(parsed, { headers: NO_STORE });
  } catch {
    return NextResponse.json(
      { error: "Failed to load global announcement center" },
      { status: 500, headers: NO_STORE },
    );
  }
}
