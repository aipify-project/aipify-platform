import { NextResponse } from "next/server";
import { updatePartnerComplianceProfile } from "@/lib/core/partner-compliance";
import { parsePartnerComplianceOverview } from "@/lib/partner-compliance";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const payload = (await request.json()) as Record<string, unknown>;
    const data = await updatePartnerComplianceProfile(supabase, payload);
    const parsed = parsePartnerComplianceOverview(data);
    if (!parsed) return NextResponse.json({ has_access: false });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "partner_compliance_profile_failed" }, { status: 500 });
  }
}
