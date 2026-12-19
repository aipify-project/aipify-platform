export function normalizeGrowthPartnerProductKey(productSlug: string | null | undefined): string {
  return typeof productSlug === "string" ? productSlug.trim().toLowerCase().replace(/-/g, "_") : "";
}
