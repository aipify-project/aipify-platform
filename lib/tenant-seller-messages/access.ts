/**
 * Membership-gated access checks for tenant-commercial DMs (pure TS).
 * Core SQL must enforce the same rules; this mirrors for API prechecks/tests.
 */

export type TenantSellerMessageAccessDenial =
  | "missing_tenant"
  | "missing_program"
  | "cross_tenant"
  | "csp_plane_forbidden"
  | "membership_inactive"
  | "unauthorized_seller"
  | "unauthorized_admin"
  | "mass_send_forbidden";

export function assertTenantAdminMayMessageSellers(input: {
  operatorTenantId: string | null | undefined;
  programOwnerTenantId: string | null | undefined;
  programId: string | null | undefined;
  programKind: string | null | undefined;
  sellerUserIds: string[];
  activeMembershipSellerIds: string[];
  massSend?: boolean;
}): { ok: true } | { ok: false; error: TenantSellerMessageAccessDenial } {
  const operator = input.operatorTenantId?.trim() ?? "";
  const owner = input.programOwnerTenantId?.trim() ?? "";
  const programId = input.programId?.trim() ?? "";
  if (!operator) return { ok: false, error: "missing_tenant" };
  if (!programId) return { ok: false, error: "missing_program" };
  if (!owner || owner !== operator) return { ok: false, error: "cross_tenant" };
  if (input.programKind && input.programKind !== "tenant_commercial") {
    return { ok: false, error: "csp_plane_forbidden" };
  }
  if (input.massSend) return { ok: false, error: "mass_send_forbidden" };
  const allowed = new Set(input.activeMembershipSellerIds.filter(Boolean));
  for (const id of input.sellerUserIds) {
    if (!id || !allowed.has(id)) return { ok: false, error: "unauthorized_seller" };
  }
  return { ok: true };
}

export function assertSellerMayAccessProgramThread(input: {
  sellerUserId: string | null | undefined;
  programId: string | null | undefined;
  membershipProgramId: string | null | undefined;
  membershipStatus: string | null | undefined;
  membershipSellerUserId: string | null | undefined;
}): { ok: true } | { ok: false; error: TenantSellerMessageAccessDenial } {
  const seller = input.sellerUserId?.trim() ?? "";
  const programId = input.programId?.trim() ?? "";
  if (!seller || !programId) return { ok: false, error: "missing_program" };
  if (input.membershipStatus !== "active") return { ok: false, error: "membership_inactive" };
  if (input.membershipProgramId !== programId) return { ok: false, error: "unauthorized_seller" };
  if (input.membershipSellerUserId !== seller) return { ok: false, error: "unauthorized_seller" };
  return { ok: true };
}
