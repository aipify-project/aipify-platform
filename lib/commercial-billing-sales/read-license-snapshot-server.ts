/**
 * Server-only Sales Partner license snapshot read.
 * Core grants EXECUTE on get_sales_partner_program_license_snapshot to service_role only
 * (intentionally — RPC has no auth.uid binding). Callers must resolve organizationId from
 * the authenticated session / Core context first and never from client body claims.
 */

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import {
  readSalesPartnerLicenseSnapshots,
  type SalesPartnerLicenseReadResult,
} from "./license-snapshot";

export async function readSalesPartnerLicenseSnapshotsForOrganization(
  organizationId: string | null | undefined,
): Promise<SalesPartnerLicenseReadResult> {
  const orgId = typeof organizationId === "string" ? organizationId.trim() : "";
  if (!orgId) {
    return { ready: false, failClosed: true, reason: "tenant_required", purchaseCtaAllowed: false };
  }

  try {
    const admin = createServiceRoleClient();
    return await readSalesPartnerLicenseSnapshots(admin, { organizationId: orgId });
  } catch {
    return { ready: false, failClosed: true, reason: "snapshot_read_error", purchaseCtaAllowed: false };
  }
}
