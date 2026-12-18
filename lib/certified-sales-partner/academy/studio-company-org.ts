/**
 * SERVER-ONLY: resolve the caller's organization for company Academy Studio publish.
 * Never trust a client-supplied organization id without membership proof.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function resolveCallerCompanyOrganizationId(
  supabase: SupabaseClient,
  authUserId: string,
): Promise<string | null> {
  const { data: userRow } = await supabase
    .from("users")
    .select("id, company_id, role")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (!userRow?.id) return null;

  const { data: orgMembership } = await supabase
    .from("organization_users")
    .select("organization_id, role, status")
    .eq("user_id", userRow.id)
    .eq("status", "active")
    .in("role", ["owner", "admin", "organization_owner", "organization_admin"])
    .limit(1)
    .maybeSingle();

  if (orgMembership?.organization_id) {
    return String(orgMembership.organization_id);
  }

  // Fallback: customers.id may equal organization id for some tenants.
  if (userRow.company_id) {
    const role = String(userRow.role ?? "").toLowerCase();
    if (["owner", "admin", "organization_owner", "organization_admin"].includes(role)) {
      const { data: customer } = await supabase
        .from("customers")
        .select("id")
        .eq("company_id", userRow.company_id)
        .limit(1)
        .maybeSingle();
      if (customer?.id) return String(customer.id);
    }
  }

  return null;
}
