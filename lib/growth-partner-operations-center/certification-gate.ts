import { publicSellerSalesRightsGranted } from "@/lib/platform/public-seller-application-review";

/** Sales links stay locked until program approval and certification are both complete. */
export function growthPartnerSalesRightsGranted(
  partnerStatus?: string | null,
  certificationStatus?: string | null,
): boolean {
  return publicSellerSalesRightsGranted(partnerStatus, certificationStatus);
}

export function isMissingGrowthPartnerRuntime(message: string | null | undefined): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("does not exist") ||
    text.includes("could not find the function") ||
    text.includes("schema cache")
  );
}
