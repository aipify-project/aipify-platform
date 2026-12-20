/**
 * Overlay helpers for active seller certification statistics.
 * Historical passed rows on suspended, terminated, or rejected relations
 * stay out of active seller counts.
 */

export type ActiveSellerCertificationStats = {
  certifiedPartners: number;
  certificationsActive: number;
};

export function overlayActiveSellerCertificationStats(
  overview: Record<string, unknown>,
  stats: ActiveSellerCertificationStats | null,
): Record<string, unknown> {
  if (!stats) return overview;
  const academyRaw = overview.academy ?? overview.academy_summary;
  const academy =
    academyRaw && typeof academyRaw === "object" && !Array.isArray(academyRaw)
      ? { ...(academyRaw as Record<string, unknown>) }
      : {};
  academy.certifications_active = stats.certificationsActive;
  return {
    ...overview,
    academy,
    certified_partners: stats.certifiedPartners,
  };
}
