/**
 * Tenant commercial Sales Partner entitlement — paid license snapshot, fail-closed.
 * Free Aipify Partner (CSP identity) remains a separate OR path in menu loading.
 *
 * Snapshot EXECUTE is service_role-only — ignores the passed client for the RPC.
 */

import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";

export async function tenantHasActiveCommercialSalesPartnerLicense(
  _client: unknown,
  organizationId: string | null | undefined,
): Promise<boolean> {
  const commercial = await readTenantCommercialLicenseForOwner(organizationId);
  return commercial.ready === true && commercial.mayOperate === true;
}
