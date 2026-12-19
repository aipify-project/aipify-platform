export const APP_GROWTH_DESTINATIONS = {
  "app.store": "/app/store",
  "app.seller_program": "/growth-partners",
  "app.seller_workspace": "/app/sales-partner",
  "app.seller_status": "/growth-partners",
  "app.academy": "/app/sales-partner",
  "app.help": "/app/support/knowledge",
  "app.profile": "/app/profile?tab=company",
} as const;

export type AppGrowthDestinationKey = keyof typeof APP_GROWTH_DESTINATIONS;

export function resolveAppGrowthDestination(key: string | null | undefined): string | null {
  if (!key) return null;
  return (APP_GROWTH_DESTINATIONS as Record<string, string>)[key] ?? null;
}
