/**
 * Bind existing GP / CSP attribution cookies after a verified workspace registration.
 * Registration source is not commission. Missing cookies are a no-op.
 */
import { tryAttributeCspRegistrationFromCookie } from "@/lib/certified-sales-partner/attribute-from-cookie";
import { extractOrganizationId } from "@/lib/certified-sales-partner/organization-id";
import { applyGrowthPartnerAttributionForOrganization } from "@/lib/growth-partner-attribution/server";

export async function bindRegistrationAttribution(input: {
  payload: unknown;
  cookieHeader: string | null;
  customerAuthUserId: string;
}): Promise<void> {
  const organizationId = extractOrganizationId(input.payload);
  if (!organizationId || !input.customerAuthUserId) return;

  await Promise.allSettled([
    applyGrowthPartnerAttributionForOrganization(organizationId),
    tryAttributeCspRegistrationFromCookie({
      cookieHeader: input.cookieHeader,
      customerOrgId: organizationId,
      customerAuthUserId: input.customerAuthUserId,
    }),
  ]);
}
