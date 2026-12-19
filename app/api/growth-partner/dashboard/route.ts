import { NextResponse } from "next/server";
import { loadGrowthPartnerOperationsCenter } from "@/lib/growth-partner-operations-center/load-center";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const user = await resolveGrowthPartnerSignupUser(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const dashboard = await supabase.rpc("get_growth_partner_dashboard");
    if (!dashboard.error && dashboard.data) {
      return NextResponse.json(dashboard.data);
    }

    const loaded = await loadGrowthPartnerOperationsCenter(supabase);
    if (!loaded.ok) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }
    return NextResponse.json(loaded.data);
  } catch {
    return NextResponse.json({ error: "Failed to load Growth Partner dashboard" }, { status: 500 });
  }
}
