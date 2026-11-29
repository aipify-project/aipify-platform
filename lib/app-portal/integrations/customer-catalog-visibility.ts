/**
 * Customer-facing integrations catalog visibility (V8).
 *
 * Stripe remains Aipify's payment engine and may stay connected when already
 * active — it must not appear as a new customer-available connector.
 * Canva stays hidden until a real customer contract / utility ships.
 *
 * Existing active connections are never deleted by this filter.
 */

/** Providers hidden from the "available to connect" customer catalog. */
export const CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS = [
  "stripe",
  "canva",
] as const;

export type CustomerCatalogHiddenProviderKey =
  (typeof CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS)[number];

export function isHiddenFromCustomerIntegrationsCatalog(
  providerKey: string | null | undefined,
): boolean {
  const key = (providerKey ?? "").trim().toLowerCase();
  if (!key) return false;
  return (CUSTOMER_CATALOG_HIDDEN_PROVIDER_KEYS as readonly string[]).includes(key);
}

export function filterCustomerIntegrationsCatalogProviders<
  T extends { provider_key: string },
>(providers: T[]): T[] {
  return providers.filter((p) => !isHiddenFromCustomerIntegrationsCatalog(p.provider_key));
}
