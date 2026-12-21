import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Recruiting organization for the public Aipify seller program.
 * The applicant customer on growth_partner_app_profiles.organization_id is not the recruiter.
 */
export async function loadSellerRecruiterName(): Promise<string | null> {
  try {
    const admin = createServiceRoleClient();
    const { data: company, error: companyError } = await admin
      .from("companies")
      .select("id")
      .eq("is_platform", true)
      .limit(1)
      .maybeSingle();
    if (companyError || !company?.id) return null;

    const { data: customer, error: customerError } = await admin
      .from("customers")
      .select("company_name")
      .eq("company_id", company.id)
      .limit(1)
      .maybeSingle();
    if (customerError) return null;
    return typeof customer?.company_name === "string" ? customer.company_name.trim() || null : null;
  } catch {
    return null;
  }
}
