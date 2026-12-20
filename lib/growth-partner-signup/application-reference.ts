import { derivedPublicSellerApplicationRef } from "@/lib/platform/public-seller-application-review";

/**
 * Public seller application reference for confirmation, email, and Platform detail.
 * Customer registry numbers stay a separate AIP value and must not replace SEL.
 */
export function resolvePublicSellerApplicationReference(input: {
  customerNumber?: string | null;
  applicationReference?: string | null;
  profileId?: string | null;
}): string | null {
  const profileId = input.profileId?.trim() ?? "";
  if (profileId) return derivedPublicSellerApplicationRef(profileId);
  const applicationReference = input.applicationReference?.trim() ?? "";
  if (applicationReference) return applicationReference;
  const customerNumber = input.customerNumber?.trim() ?? "";
  return customerNumber || null;
}
