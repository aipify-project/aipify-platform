import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isPilotKillSwitchActive } from "@/lib/platform/unonight-pilot-kill-switch";

/** Platform admin only — no browser-triggered sync from APP. */
export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const center = await supabase.rpc("get_platform_unonight_pilot_health");
    if (!center.error && isPilotKillSwitchActive(center.data)) {
      return NextResponse.json(
        { ok: false, error: "pilot_kill_switch_active" },
        { status: 409 },
      );
    }

    const { data, error } = await supabase.rpc("platform_run_unonight_pilot_discovery");
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 403 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to run pilot discovery" }, { status: 500 });
  }
}
