/**
 * Shared product filter keys for Customer Center and License Register.
 * Keys come from the canonical product registry and licensed Core module keys.
 */

export const CUSTOMER_PRODUCT_FILTER_ALIASES: Record<string, readonly string[]> = {
  kompis_web: ["kompis_web", "website_kompis"],
  website_kompis: ["kompis_web", "website_kompis"],
  kompis_bedrift: ["kompis_bedrift"],
  sales_partner_commercial: ["sales_partner_commercial", "sales_partner"],
  sales_partner: ["sales_partner_commercial", "sales_partner"],
  app_subscription: ["app_subscription", "app_license"],
  app_license: ["app_subscription", "app_license"],
};

export function normalizeProductFilterKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function productFilterMatches(
  selected: string | null | undefined,
  candidateKeys: ReadonlyArray<string | null | undefined>,
): boolean {
  const needle = normalizeProductFilterKey(selected);
  if (!needle || needle === "all") return true;
  const aliases = new Set(
    (CUSTOMER_PRODUCT_FILTER_ALIASES[needle] ?? [needle]).map((key) => key.toLowerCase()),
  );
  return candidateKeys.some((key) => {
    const normalized = normalizeProductFilterKey(key);
    if (!normalized) return false;
    if (aliases.has(normalized)) return true;
    const candidateAliases = CUSTOMER_PRODUCT_FILTER_ALIASES[normalized];
    return Boolean(candidateAliases?.some((alias) => aliases.has(alias)));
  });
}

export function uniqueProductFilterKeys(
  keys: ReadonlyArray<string | null | undefined>,
): string[] {
  const values = new Set<string>();
  for (const key of keys) {
    const normalized = normalizeProductFilterKey(key);
    if (normalized) values.add(normalized);
  }
  return Array.from(values).sort();
}
