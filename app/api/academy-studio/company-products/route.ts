import { NextResponse } from "next/server";
import { resolveCallerCompanyOrganizationId } from "@/lib/certified-sales-partner/academy/studio-company-org";
import { listPublishedCompanyCourseProductFamilies } from "@/lib/sales-partner-commercial-product/company-course-product-bind";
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

    const products = await listPublishedCompanyCourseProductFamilies(supabase);
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "company_products_unavailable" }, { status: 500 });
  }
}
