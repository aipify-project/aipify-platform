import { NextResponse } from "next/server";
import { sanitizeGrowthDestination } from "@/lib/app-growth/destinations";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** Email and external fan-out stay off — portal persist/draft/publish status only. */
const FORBIDDEN_LIVE_FANOUT_ACTIONS = new Set(["send_email", "broadcast_live", "fanout_external"]);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action.trim() : "";
    if (!action) {
      return NextResponse.json({ error: "Action required" }, { status: 400, headers: NO_STORE });
    }
    if (FORBIDDEN_LIVE_FANOUT_ACTIONS.has(action)) {
      return NextResponse.json(
        { error: "external_delivery_disabled", code: "activation_gate" },
        { status: 403, headers: NO_STORE },
      );
    }

    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const filters = body.audience_filters;
    if (filters && typeof filters === "object" && !Array.isArray(filters)) {
      const record = filters as Record<string, unknown>;
      if (typeof record.cta_href === "string" && record.cta_href.trim()) {
        if (!sanitizeGrowthDestination(record.cta_href)) {
          return NextResponse.json(
            { error: "cta_href_not_allowed", code: "validation" },
            { status: 400, headers: NO_STORE },
          );
        }
      }
    }

    const { data, error } = await supabase.rpc("record_global_announcement_action", {
      p_payload: body,
    });
    if (error) {
      const missing =
        /function .*record_global_announcement_action|does not exist|schema cache/i.test(
          error.message,
        );
      return NextResponse.json(
        {
          error: missing ? "announcement_center_not_provisioned" : error.message,
          code: missing ? "not_provisioned" : "rpc_error",
        },
        { status: missing ? 503 : 400, headers: NO_STORE },
      );
    }

    return NextResponse.json(data, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Action failed" }, { status: 500, headers: NO_STORE });
  }
}
