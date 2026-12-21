import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service-role";

/** Recruiting organization display name from the seller's canonical customer/org. */
export async function loadSellerRecruiterName(
  organizationId: string | null | undefined,
): Promise<string | null> {
  const id = organizationId?.trim();
  if (!id) return null;
  try {
    const admin = createServiceRoleClient();
    const { data } = await admin
      .from("customers")
      .select("company_name")
      .eq("id", id)
      .maybeSingle();
    return typeof data?.company_name === "string" ? data.company_name.trim() || null : null;
  } catch {
    return null;
  }
}
