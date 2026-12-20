import { derivedPublicSellerApplicationRef } from "@/lib/platform/public-seller-application-review";

/** One application reference for APP success, Platform review, and email. */
export function resolvePublicSellerApplicationReference(input: {
  customerNumber?: string | null;
  applicationReference?: string | null;
  profileId?: string | null;
}): string | null {
  const customerNumber = input.customerNumber?.trim() ?? "";
  if (customerNumber) return customerNumber;
  const applicationReference = input.applicationReference?.trim() ?? "";
  if (applicationReference) return applicationReference;
  const profileId = input.profileId?.trim() ?? "";
  if (!profileId) return null;
  return derivedPublicSellerApplicationRef(profileId);
}
