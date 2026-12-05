import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isPilotKillSwitchActive,
  PILOT_KILL_SWITCH_BLOCKED_ACTIONS,
} from "@/lib/platform/unonight-pilot-kill-switch";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = (await request.json()) as { action?: string; payload?: Record<string, unknown> };
    if (!body.action) {
      return NextResponse.json({ ok: false, error: "action required" }, { status: 400 });
    }

    if (PILOT_KILL_SWITCH_BLOCKED_ACTIONS.has(body.action)) {
      const center = await supabase.rpc("get_platform_unonight_pilot_health");
      if (!center.error && isPilotKillSwitchActive(center.data)) {
        return NextResponse.json(
          { ok: false, error: "pilot_kill_switch_active" },
          { status: 409 },
        );
      }
    }

    const { data, error } = await supabase.rpc("platform_set_unonight_pilot_state", {
      p_action: body.action,
      p_payload: body.payload ?? {},
    });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 403 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to update pilot state" }, { status: 500 });
  }
}
