/** Sales links and marketing tools stay locked until certification is complete. */

export function growthPartnerSalesRightsGranted(
  partnerStatus?: string | null,
  certificationStatus?: string | null,
): boolean {
  const partner = (partnerStatus ?? "").trim().toLowerCase();
  const certification = (certificationStatus ?? "").trim().toLowerCase();
  if (partner === "certified") return true;
  return certification === "certified" || certification === "verified";
}

export function isMissingGrowthPartnerRuntime(message: string | null | undefined): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("does not exist") ||
    text.includes("could not find the function") ||
    text.includes("schema cache")
  );
}
