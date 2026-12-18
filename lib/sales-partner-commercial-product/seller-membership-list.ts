/**
 * Tenant-commercial seller membership directory — read path against LIVE Core
 * `sales_partner_program_memberships`. Writes (invite/approve/suspend) stay gated.
 */

import { resolveMerchantStagingGate } from "./staging-activation-gates";

export type SellerMembershipStatus =
  | "active"
  | "invited"
  | "pending_application"
  | "waitlist"
  | "suspended"
  | "declined"
  | "other";

export type SellerMembershipRow = {
  membershipId: string;
  sellerUserId: string | null;
  applicantEmail?: string | null;
  fullName?: string | null;
  companyName?: string | null;
  role: string;
  status: SellerMembershipStatus;
  updatedAt: string | null;
};

export type SellerMembershipListResult = {
  ok: true;
  programId: string;
  rows: SellerMembershipRow[];
  counts: {
    active: number;
    invited: number;
    pendingApplication: number;
    waitlist: number;
    suspended: number;
  };
};

function mapStatus(raw: string): SellerMembershipStatus {
  if (raw === "active") return "active";
  if (raw === "invited") return "invited";
  if (raw === "pending" || raw === "pending_application" || raw === "applied") {
    return "pending_application";
  }
  if (raw === "waitlist") return "waitlist";
  if (raw === "suspended") return "suspended";
  if (raw === "declined" || raw === "rejected") return "declined";
  return "other";
}

/**
 * Service-role read after organizationId is authenticated APP context.
 * Never returns cross-tenant rows (program must belong to owner_tenant_id).
 */
export async function listTenantCommercialSellerMemberships(input: {
  organizationId: string;
  programId: string;
}): Promise<SellerMembershipListResult | null> {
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
      .select("id, seller_user_id, role, status, updated_at")
      .eq("program_id", programId)
      .order("updated_at", { ascending: false });

    if (error || !Array.isArray(rows)) return null;

    const mapped: SellerMembershipRow[] = [];
    const counts = {
      active: 0,
      invited: 0,
      pendingApplication: 0,
      waitlist: 0,
      suspended: 0,
    };

    for (const row of rows) {
      const role = typeof row.role === "string" ? row.role : "";
      const status = mapStatus(typeof row.status === "string" ? row.status : "");
      // Capacity seats are sellers only — still list owner/admin for transparency as other.
      if (role === "seller") {
        if (status === "active") counts.active += 1;
        if (status === "invited") counts.invited += 1;
        if (status === "pending_application") counts.pendingApplication += 1;
        if (status === "waitlist") counts.waitlist += 1;
        if (status === "suspended") counts.suspended += 1;
      }
      mapped.push({
        membershipId: String(row.id),
        sellerUserId: row.seller_user_id ? String(row.seller_user_id) : null,
        role,
        status,
        updatedAt: row.updated_at ? String(row.updated_at) : null,
      });
    }

    await attachSellerDirectoryIdentity(admin, orgId, programId, mapped);

    return { ok: true, programId, rows: mapped, counts };
  } catch {
    return null;
  }
}

async function readDirectoryRows(
  admin: unknown,
  table: string,
  columns: string,
  organizationId: string,
  programId: string,
): Promise<Array<Record<string, unknown>>> {
  const client = admin as {
    from: (name: string) => {
      select: (cols: string) => {
        eq: (column: string, value: string) => {
          eq: (column: string, value: string) => Promise<{ data: unknown }>;
        };
      };
    };
  };
  const { data } = await client
    .from(table)
    .select(columns)
    .eq("program_id", programId)
    .eq("owner_tenant_id", organizationId);
  return Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
}

async function attachSellerDirectoryIdentity(
  admin: unknown,
  organizationId: string,
  programId: string,
  rows: SellerMembershipRow[],
) {
  const byUser = new Map<
    string,
    { applicantEmail: string | null; fullName: string | null; companyName: string | null }
  >();

  try {
    const invites = await readDirectoryRows(
      admin,
      "sales_partner_seller_invitations",
      "accepted_user_id, invitee_email, invitee_full_name",
      organizationId,
      programId,
    );
    for (const invite of invites) {
      const userId =
        typeof invite.accepted_user_id === "string" ? invite.accepted_user_id : null;
      if (!userId) continue;
      byUser.set(userId, {
        applicantEmail:
          typeof invite.invitee_email === "string" ? invite.invitee_email : null,
        fullName:
          typeof invite.invitee_full_name === "string" ? invite.invitee_full_name : null,
        companyName: null,
      });
    }
  } catch {
    // Invitation identity is optional until the writer is LIVE.
  }

  try {
    const applications = await readDirectoryRows(
      admin,
      "sales_partner_seller_applications",
      "applicant_auth_user_id, applicant_email, full_name, company_name",
      organizationId,
      programId,
    );
    for (const application of applications) {
      const userId =
        typeof application.applicant_auth_user_id === "string"
          ? application.applicant_auth_user_id
          : null;
      if (!userId) continue;
      const current = byUser.get(userId);
      byUser.set(userId, {
        applicantEmail:
          (typeof application.applicant_email === "string"
            ? application.applicant_email
            : null) ?? current?.applicantEmail ?? null,
        fullName:
          (typeof application.full_name === "string" ? application.full_name : null) ??
          current?.fullName ??
          null,
        companyName:
          typeof application.company_name === "string" ? application.company_name : null,
      });
    }
  } catch {
    // Application identity is optional when the applications table is unavailable.
  }

  for (const row of rows) {
    if (!row.sellerUserId) continue;
    const identity = byUser.get(row.sellerUserId);
    if (!identity) continue;
    row.applicantEmail = identity.applicantEmail;
    row.fullName = identity.fullName;
    row.companyName = identity.companyName;
  }
}

/** Activate seat via LIVE Core RPC — APP flag must be true before calling. */
const SELLER_SEAT_ACTIVATION_COMPILE = false;
export const SELLER_SEAT_ACTIVATION_ACTIVATED = resolveMerchantStagingGate(
  "SELLER_SEAT_ACTIVATION_ACTIVATED",
  SELLER_SEAT_ACTIVATION_COMPILE,
);

const SELLER_APPLICATION_WRITES_COMPILE = false;
export const SELLER_APPLICATION_WRITES_ACTIVATED = resolveMerchantStagingGate(
  "SELLER_APPLICATION_WRITES_ACTIVATED",
  SELLER_APPLICATION_WRITES_COMPILE,
);
