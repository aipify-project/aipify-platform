/**
 * Tenant-commercial membership summary — seller seats vs program owners.
 *
 * Authoritative seat definition (V10 / Agent 2): active seller =
 * role='seller' AND status='active'. Program owners/admins never consume seats.
 * After Production Y10A, dashboard capacity uses get_sales_partner_program_license_snapshot;
 * this summary remains for pending invitations and diagnostics.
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

    const { countActiveSellersFromMemberships } = await import("./active-seller-capacity");
    const counted = countActiveSellersFromMemberships(rows);

    return {
      programId,
      activeSellerCount: counted.activeSellerCount,
      activeOwnerAdminCount: counted.activeOwnerAdminCount,
      pendingInvitationCount: counted.pendingInvitationCount,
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
