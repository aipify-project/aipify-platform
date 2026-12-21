import { NextResponse } from "next/server";
import { getPartnerComplianceTaxProfile } from "@/lib/core/partner-compliance";
import { parsePartnerComplianceTaxProfile } from "@/lib/partner-compliance";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const data = await getPartnerComplianceTaxProfile(supabase);
    const parsed = parsePartnerComplianceTaxProfile(data);
    if (!parsed) return NextResponse.json({ has_access: false });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "partner_compliance_tax-profile_failed" }, { status: 500 });
  }
}
