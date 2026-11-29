/**
 * Resolve tenant-commercial messaging context from Core license snapshot.
 * Never invent program IDs. Fail closed when license/program missing.
 *
 * Snapshot EXECUTE is service_role-only — uses commercial-license-read.
 */

import {
  readTenantCommercialLicenseForOwner,
  type TenantCommercialLicenseRead,
} from "@/lib/sales-partner-commercial-product/commercial-license-read";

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

type CommercialReader = (
  ownerTenantId: string | null | undefined,
) => Promise<TenantCommercialLicenseRead>;

export async function resolveTenantSellerMessagesContext(
  _supabase: unknown,
  organizationId: string | null | undefined,
  readLicense: CommercialReader = readTenantCommercialLicenseForOwner,
): Promise<TenantSellerMessagesContext> {
  const org = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!org) return { ok: false, reason: "tenant_required" };

  const commercial = await readLicense(org);
  if (!commercial.ready) {
    return { ok: false, reason: "license_unavailable" };
  }
  if (!commercial.mayOperate) {
    return { ok: false, reason: "license_inactive" };
  }

  return {
    ok: true,
    programId: commercial.snapshot.program.programId,
    ownerTenantId: commercial.snapshot.program.ownerTenantId,
    licenseActive: true,
  };
}
