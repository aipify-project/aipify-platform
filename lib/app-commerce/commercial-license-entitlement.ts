/**
 * Tenant commercial Sales Partner entitlement — paid license snapshot, fail-closed.
 * Free Aipify Partner (CSP identity) remains a separate OR path in menu loading.
 */
import { readSalesPartnerLicenseSnapshots } from "@/lib/commercial-billing-sales/license-snapshot";
import { resolveCommercialLicenseOperationalAccess } from "@/lib/sales-partner-commercial-license/access";
import type { CspRpcClient } from "@/lib/certified-sales-partner/core-rpc";

export async function tenantHasActiveCommercialSalesPartnerLicense(
  client: CspRpcClient,
  organizationId: string | null | undefined
): Promise<boolean> {
  const orgId = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!orgId) return false;

  try {
    const read = await readSalesPartnerLicenseSnapshots(client, { organizationId: orgId });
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
