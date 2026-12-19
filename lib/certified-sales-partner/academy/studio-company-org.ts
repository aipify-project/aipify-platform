/**
 * SERVER-ONLY: resolve the caller's organization for company Academy Studio publish.
 * Never trust a client-supplied organization id without membership proof.
 * Session clients cannot read organization_users or customers directly; use the
 * canonical APP tenant RPC that already binds the signed-in user to one company.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function asOrganizationId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed : null;
}

async function rpcOrganizationId(
  supabase: SupabaseClient,
  fn: "_app_active_organization_id_for_auth" | "_presence_tenant_for_auth",
): Promise<string | null> {
  const { data, error } = await supabase.rpc(fn);
  if (error) return null;
  return asOrganizationId(data);
}

export async function resolveCallerCompanyOrganizationId(
  supabase: SupabaseClient,
  authUserId: string,
): Promise<string | null> {
  if (!UUID_RE.test(authUserId.trim())) return null;

  const activeOrg = await rpcOrganizationId(supabase, "_app_active_organization_id_for_auth");
  if (activeOrg) return activeOrg;

  const presenceTenant = await rpcOrganizationId(supabase, "_presence_tenant_for_auth");
  if (presenceTenant) return presenceTenant;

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
    return asOrganizationId(String(orgMembership.organization_id));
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
      if (customer?.id) return asOrganizationId(String(customer.id));
    }
  }

  return null;
}
