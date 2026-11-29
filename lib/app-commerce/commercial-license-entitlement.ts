/**
 * Tenant commercial Sales Partner entitlement — paid license snapshot, fail-closed.
 * Free Aipify Partner (CSP identity) remains a separate OR path in menu loading.
 * Snapshot RPC is service_role-only; organizationId must be session-resolved.
 */
import { readSalesPartnerLicenseSnapshotsForOrganization } from "@/lib/commercial-billing-sales/read-license-snapshot-server";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license/access";

export async function tenantHasActiveCommercialSalesPartnerLicense(
  organizationId: string | null | undefined,
): Promise<boolean> {
  const orgId = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!orgId) return false;

  try {
    const read = await readSalesPartnerLicenseSnapshotsForOrganization(orgId);
    if (!read.ready) return false;
    for (const snapshot of read.snapshots) {
      if (snapshot.program.kind !== "tenant_commercial") continue;
      if (resolveCommercialLicenseOperationalAccess(snapshot).mayOperateProgram) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
