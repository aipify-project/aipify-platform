/**
 * SERVER-ONLY: resolve the caller's organization for company Academy Studio publish.
 * Never trust a client-supplied organization id without active admin membership.
 * A stale user company field is not a membership fallback.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADMIN_ROLES = ["owner", "admin", "organization_owner", "organization_admin"] as const;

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

async function callerIsActiveCompanyAdmin(
  supabase: SupabaseClient,
  authUserId: string,
  organizationId: string,
): Promise<boolean> {
  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  if (!userRow?.id) return false;

  const { data: membership } = await supabase
    .from("organization_users")
    .select("organization_id, role, status")
    .eq("user_id", userRow.id)
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .in("role", [...ADMIN_ROLES])
    .limit(1)
    .maybeSingle();

  return Boolean(membership?.organization_id);
}

export async function resolveCallerCompanyOrganizationId(
  supabase: SupabaseClient,
  authUserId: string,
  preferredOrganizationId?: string | null,
): Promise<string | null> {
  if (!UUID_RE.test(authUserId.trim())) return null;

  const preferred = asOrganizationId(preferredOrganizationId ?? "");
  if (preferred && (await callerIsActiveCompanyAdmin(supabase, authUserId, preferred))) {
    return preferred;
  }

  const activeOrg = await rpcOrganizationId(supabase, "_app_active_organization_id_for_auth");
  if (activeOrg && (await callerIsActiveCompanyAdmin(supabase, authUserId, activeOrg))) {
    return activeOrg;
  }

  const presenceTenant = await rpcOrganizationId(supabase, "_presence_tenant_for_auth");
  if (presenceTenant && (await callerIsActiveCompanyAdmin(supabase, authUserId, presenceTenant))) {
    return presenceTenant;
  }

  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (!userRow?.id) return null;

  const { data: orgMembership } = await supabase
    .from("organization_users")
    .select("organization_id, role, status")
    .eq("user_id", userRow.id)
    .eq("status", "active")
    .in("role", [...ADMIN_ROLES])
    .limit(1)
    .maybeSingle();

  if (orgMembership?.organization_id) {
    return asOrganizationId(String(orgMembership.organization_id));
  }

  return null;
}
