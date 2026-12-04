/**
 * Platform Kompis FAQ / knowledge audience contract.
 * Audience selection is not authorization — server scope still gates retrieval.
 */

export const PLATFORM_KOMPIS_AUDIENCES = [
  "public_aipify",
  "platform_admin",
  "app_customer",
  "growth_partner",
  "merchant_sales_partner",
  "platform_support",
] as const;

export type PlatformKompisAudience = (typeof PLATFORM_KOMPIS_AUDIENCES)[number];

export const PLATFORM_KOMPIS_VISIBILITY_PURPOSES = [
  "faq_display",
  "kompis_retrieval",
  "internal_only",
] as const;

export type PlatformKompisVisibilityPurpose =
  (typeof PLATFORM_KOMPIS_VISIBILITY_PURPOSES)[number];

/** Semantic icon IDs from the global Codex icon pack (#761). */
export const PLATFORM_KOMPIS_AUDIENCE_ICONS: Record<PlatformKompisAudience, string> = {
  public_aipify: "globe",
  platform_admin: "shield",
  app_customer: "building",
  growth_partner: "handCoins",
  merchant_sales_partner: "shoppingCart",
  platform_support: "headset",
};

export function isPlatformKompisAudience(value: unknown): value is PlatformKompisAudience {
  return (
    typeof value === "string" &&
    (PLATFORM_KOMPIS_AUDIENCES as readonly string[]).includes(value)
  );
}

export function parsePlatformKompisAudiences(raw: unknown): PlatformKompisAudience[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<PlatformKompisAudience>();
  for (const item of raw) {
    if (isPlatformKompisAudience(item)) seen.add(item);
  }
  return [...seen];
}

/**
 * Default audience for a workspace — never "all".
 * Unknown / missing audience yields empty (fail closed for publication).
 */
export function defaultAudiencesForWorkspace(
  workspace: "platform" | "app" | "growth_partner" | "merchant_sales_partner" | "public" | "support",
): PlatformKompisAudience[] {
  switch (workspace) {
    case "public":
      return ["public_aipify"];
    case "platform":
      return ["platform_admin"];
    case "app":
      return ["app_customer"];
    case "growth_partner":
      return ["growth_partner"];
    case "merchant_sales_partner":
      return ["merchant_sales_partner"];
    case "support":
      return ["platform_support"];
    default:
      return [];
  }
}

export function audiencesAllowRetrieval(
  itemAudiences: readonly PlatformKompisAudience[],
  requestAudiences: readonly PlatformKompisAudience[],
): boolean {
  if (itemAudiences.length === 0) return false;
  if (requestAudiences.length === 0) return false;
  return requestAudiences.some((audience) => itemAudiences.includes(audience));
}
