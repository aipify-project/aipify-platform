/**
 * Resolve tenant-commercial messaging context from Core license snapshot.
 * Never invent program IDs. Fail closed when license/program missing.
 * Snapshot RPC is service_role-only — organizationId must be session-resolved.
 */

import type { SalesPartnerLicenseReadResult } from "@/lib/commercial-billing-sales/license-snapshot";

export type TenantSellerMessagesContext =
  | {
      ok: true;
      programId: string;
      ownerTenantId: string;
      licenseActive: true;
    }
  | {
      ok: false;
      reason:
        | "tenant_required"
        | "license_unavailable"
        | "program_missing"
        | "license_inactive";
    };

export async function resolveTenantSellerMessagesContext(
  organizationId: string | null | undefined,
  options?: {
    /** Test inject only — production uses service-role snapshot read. */
    readLicense?: (
      organizationId: string,
    ) => Promise<SalesPartnerLicenseReadResult>;
  },
): Promise<TenantSellerMessagesContext> {
  const org = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!org) return { ok: false, reason: "tenant_required" };

  const reader =
    options?.readLicense ??
    (await import("@/lib/commercial-billing-sales/read-license-snapshot-server"))
      .readSalesPartnerLicenseSnapshotsForOrganization;
  const license = await reader(org);
  if (!license.ready || license.snapshots.length === 0) {
    return { ok: false, reason: "license_unavailable" };
  }

  const commercial = license.snapshots.find((s) => s.program.kind === "tenant_commercial");
  if (!commercial) return { ok: false, reason: "program_missing" };
  if (commercial.status !== "active" && commercial.status !== "grace_period") {
    return { ok: false, reason: "license_inactive" };
  }

  return {
    ok: true,
    programId: commercial.program.programId,
    ownerTenantId: commercial.program.ownerTenantId,
    licenseActive: true,
  };
}
