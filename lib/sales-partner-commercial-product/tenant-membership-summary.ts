/**
 * Tenant-commercial membership summary — seller seats vs program owners.
 *
 * Core license snapshot `active_seller_count` counts every active membership
 * (including program_owner). Capacity for inviting sellers must present
 * role=seller (+ invited) distinctly so owners are not shown as sellers.
 *
 * Service-role read only AFTER organizationId is resolved from authenticated APP context.
 */

export type TenantMembershipSummary = {
  programId: string;
  /** Active memberships with role = seller only. */
  activeSellerCount: number;
  /** Active program_owner + program_admin (not seller seats). */
  activeOwnerAdminCount: number;
  /** Invited not yet active. */
  pendingInvitationCount: number;
  /** Snapshot total active memberships (includes owners) — diagnostic only. */
  snapshotActiveMembershipCount: number | null;
  maxActiveSellers: number | null;
};

export async function readTenantCommercialMembershipSummary(input: {
  organizationId: string;
  programId: string;
  snapshotActiveMembershipCount?: number | null;
  maxActiveSellers?: number | null;
}): Promise<TenantMembershipSummary | null> {
  const orgId = input.organizationId.trim();
  const programId = input.programId.trim();
  if (!orgId || !programId) return null;

  let admin;
  try {
    const { createServiceRoleClient } = await import("@/lib/supabase/service-role");
    admin = createServiceRoleClient();
  } catch {
    return null;
  }

  try {
    // Confirm program belongs to this tenant before reading memberships.
    const { data: program, error: programError } = await admin
      .from("sales_partner_programs")
      .select("id, owner_tenant_id, kind")
      .eq("id", programId)
      .eq("owner_tenant_id", orgId)
      .eq("kind", "tenant_commercial")
      .maybeSingle();

    if (programError || !program) return null;

    const { data: rows, error } = await admin
      .from("sales_partner_program_memberships")
      .select("role, status")
      .eq("program_id", programId);

    if (error || !Array.isArray(rows)) return null;

    let activeSellerCount = 0;
    let activeOwnerAdminCount = 0;
    let pendingInvitationCount = 0;

    for (const row of rows) {
      const role = typeof row.role === "string" ? row.role : "";
      const status = typeof row.status === "string" ? row.status : "";
      if (status === "invited") {
        pendingInvitationCount += 1;
        continue;
      }
      if (status !== "active") continue;
      if (role === "seller") activeSellerCount += 1;
      else if (role === "program_owner" || role === "program_admin") activeOwnerAdminCount += 1;
    }

    return {
      programId,
      activeSellerCount,
      activeOwnerAdminCount,
      pendingInvitationCount,
      snapshotActiveMembershipCount:
        typeof input.snapshotActiveMembershipCount === "number"
          ? input.snapshotActiveMembershipCount
          : null,
      maxActiveSellers:
        typeof input.maxActiveSellers === "number" ? input.maxActiveSellers : null,
    };
  } catch {
    return null;
  }
}
