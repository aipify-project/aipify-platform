/**
 * Map provider scope codes → customer-facing i18n label keys.
 * Never show raw scope strings (read_products, etc.) in APP UI.
 */

export type CicScopeLabelKey =
  | "cicScopeProductsVariants"
  | "cicScopeOrdersSales"
  | "cicScopeInventory"
  | "cicScopeWebhooks"
  | "cicScopeGenericRead";

const SCOPE_LABEL_MAP: Record<string, CicScopeLabelKey> = {
  read_products: "cicScopeProductsVariants",
  read_orders: "cicScopeOrdersSales",
  read_inventory: "cicScopeInventory",
  read_webhooks: "cicScopeWebhooks",
};

export function cicScopeLabelKey(scope: string): CicScopeLabelKey {
  return SCOPE_LABEL_MAP[scope] ?? "cicScopeGenericRead";
}

export function mapCicScopesToLabelKeys(
  scopes: readonly string[],
): CicScopeLabelKey[] {
  const keys: CicScopeLabelKey[] = [];
  const seen = new Set<CicScopeLabelKey>();
  for (const scope of scopes) {
    const key = cicScopeLabelKey(scope);
    if (seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
  }
  return keys;
}
