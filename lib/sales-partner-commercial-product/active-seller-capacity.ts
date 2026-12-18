/**
 * Authoritative active-seller capacity definition (Agent 4 V10 ↔ Agent 2).
 *
 * Active seller = membership with role = 'seller' AND status = 'active'.
 * Program owners and program admins are NOT active sellers and must not consume seats.
 * Invited / inactive / removed memberships do not consume seats.
 *
 * Same Core definition must drive:
 * - assert_sales_partner_seller_capacity
 * - get_sales_partner_program_license_snapshot.active_seller_count
 * - Subscription Center / Sales Partner Dashboard / Platform displays
 *
 * APP must not invent a parallel license entitlement model.
 */

export const ACTIVE_SELLER_CAPACITY_DEFINITION = {
  version: "v10",
  activeSellerRole: "seller" as const,
  activeSellerStatus: "active" as const,
  excludedRoles: ["program_owner", "program_admin", "read_only"] as const,
  excludedStatuses: ["inactive", "invited", "removed", "waitlist"] as const,
  coreRpcAssert: "assert_sales_partner_seller_capacity",
  coreRpcSnapshot: "get_sales_partner_program_license_snapshot",
  sqlCandidate:
    "supabase/migrations/candidates/20261204200000_sales_partner_active_seller_capacity_role_filter_v10.sql",
  agent2Alignment:
    "Agent 2 Subscription / license surfaces must read Core active_seller_count after V10 role filter — no local seat math.",
} as const;

export type ActiveSellerCapacityCounts = {
  /** role=seller AND status=active — seat consumers */
  activeSellerCount: number;
  /** program_owner + program_admin with status=active — not seats */
  activeOwnerAdminCount: number;
  pendingInvitationCount: number;
  maxActiveSellers: number | null;
  seatsRemaining: number | null;
};

export function countActiveSellersFromMemberships(
  rows: ReadonlyArray<{ role?: unknown; status?: unknown }>,
): Pick<
  ActiveSellerCapacityCounts,
  "activeSellerCount" | "activeOwnerAdminCount" | "pendingInvitationCount"
> {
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

  return { activeSellerCount, activeOwnerAdminCount, pendingInvitationCount };
}

export function buildActiveSellerCapacityCounts(input: {
  memberships: ReadonlyArray<{ role?: unknown; status?: unknown }>;
  maxActiveSellers: number | null | undefined;
}): ActiveSellerCapacityCounts {
  const counted = countActiveSellersFromMemberships(input.memberships);
  const max =
    typeof input.maxActiveSellers === "number" &&
    Number.isInteger(input.maxActiveSellers) &&
    input.maxActiveSellers >= 0
      ? input.maxActiveSellers
      : null;
  return {
    ...counted,
    maxActiveSellers: max,
    seatsRemaining: max == null ? null : Math.max(0, max - counted.activeSellerCount),
  };
}

/**
 * After Production Y10A (role_seller_active_only), snapshot is authoritative.
 * Membership recount is fallback only when snapshot is missing.
 */
export function preferMembershipSellerCountOverSnapshot(input: {
  membershipSellerCount: number;
  snapshotActiveMembershipCount: number | null | undefined;
}): number {
  if (
    typeof input.snapshotActiveMembershipCount === "number" &&
    Number.isInteger(input.snapshotActiveMembershipCount) &&
    input.snapshotActiveMembershipCount >= 0
  ) {
    return input.snapshotActiveMembershipCount;
  }
  return input.membershipSellerCount;
}
