import { NextResponse } from "next/server";
import { resolveCompanyIssuerReadiness } from "@/lib/certified-sales-partner/academy/company-issuer-readiness";
import { resolveCallerCompanyOrganizationId } from "@/lib/certified-sales-partner/academy/studio-company-org";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const organizationId = await resolveCallerCompanyOrganizationId(supabase, user.id);
    if (!organizationId) {
      return NextResponse.json({ error: "company_unavailable" }, { status: 403 });
    }

    const readiness = await resolveCompanyIssuerReadiness(organizationId);
    return NextResponse.json(readiness);
  } catch {
    return NextResponse.json({ error: "issuer_readiness_unavailable" }, { status: 500 });
  }
}
