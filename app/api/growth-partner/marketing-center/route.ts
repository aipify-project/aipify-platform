import { NextResponse } from "next/server";
import { growthPartnerSalesRightsGranted } from "@/lib/growth-partner-operations-center/certification-gate";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { createClient } from "@/lib/supabase/server";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export async function GET() {
  try {
    const supabase = await createClient();
    const user = await resolveGrowthPartnerSignupUser(supabase);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const access = await supabase.rpc("_gp456_access");
    const accessRow = asRecord(access.data);
    if (!access.error && accessRow.found === false) {
      return NextResponse.json({ found: false, error: "Growth Partner profile not found" });
    }
    if (
      !access.error &&
      accessRow.found === true &&
      !growthPartnerSalesRightsGranted(
        typeof accessRow.partner_status === "string" ? accessRow.partner_status : null,
        typeof accessRow.certification_status === "string" ? accessRow.certification_status : null,
      )
    ) {
      return NextResponse.json({
        found: true,
        sales_locked: true,
        partner_status: accessRow.partner_status ?? "certification_required",
        certification_status: accessRow.certification_status ?? "pending",
        marketing_templates: [],
        campaign_links: [],
      });
    }

    const { data, error } = await supabase.rpc("get_growth_partner_marketing_attribution_center");
    if (error) return NextResponse.json({ error: "unavailable" }, { status: 400 });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to load Growth Partner Marketing Center" }, { status: 500 });
  }
}
