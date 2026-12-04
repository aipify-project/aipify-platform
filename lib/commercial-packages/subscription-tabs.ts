/**
 * APP Subscription & License Center — internal tab contract (?tab=).
 * Sidebar keeps a single Abonnement entry; deep-links land on the matching tab.
 *
 * Visible tabs: Oversikt | Mine produkter | Kapasitet og bruk | Nettsteder |
 * Lisenser | Fakturaer | Betaling.
 * Produktbutikk is the global `/app/explore` destination.
 * `?tab=store` / `addons` are deep-link aliases that redirect to `/app/explore`.
 */

export const SUBSCRIPTION_TAB_IDS = [
  "overview",
  "products",
  "store",
  "addons",
  "capacity",
  "sites",
  "license",
  "invoices",
  "payment",
] as const;

export type SubscriptionTabId = (typeof SUBSCRIPTION_TAB_IDS)[number];

/** Tabs shown in the Abonnement tab strip. */
export const SUBSCRIPTION_VISIBLE_TAB_IDS: readonly SubscriptionTabId[] = [
  "overview",
  "products",
  "capacity",
  "sites",
  "license",
  "invoices",
  "payment",
];

export const DEFAULT_SUBSCRIPTION_TAB: SubscriptionTabId = "overview";

export const SUBSCRIPTION_ROUTE = "/app/account/subscription";

const ALIASES: Record<string, SubscriptionTabId> = {
  overview: "overview",
  oversigt: "overview",
  products: "products",
  mine: "products",
  "my-products": "products",
  store: "store",
  shop: "store",
  catalog: "store",
  packages: "store",
  // Legacy Tilleggsmoduler → Produktbutikk
  addons: "store",
  modules: "store",
  tilleggsmoduler: "store",
  capacity: "capacity",
  usage: "capacity",
  kapasitet: "capacity",
  sites: "sites",
  websites: "sites",
  nettsteder: "sites",
  domains: "sites",
  license: "license",
  licence: "license",
  lisens: "license",
  licenses: "license",
  lisenser: "license",
  invoices: "invoices",
  fakturaer: "invoices",
  billing: "invoices",
  payment: "payment",
  betaling: "payment",
  "payment-methods": "payment",
};

export function isSubscriptionTabId(value: unknown): value is SubscriptionTabId {
  return typeof value === "string" && (SUBSCRIPTION_TAB_IDS as readonly string[]).includes(value);
}

/** Invalid / missing → overview. Legacy `addons` lands on store. Safe for SSR + client. */
export function parseSubscriptionTab(raw: string | null | undefined): SubscriptionTabId {
  if (!raw) return DEFAULT_SUBSCRIPTION_TAB;
  const key = raw.trim().toLowerCase();
  if (key === "addons" || key === "modules" || key === "tilleggsmoduler") {
    return "store";
  }
  if (isSubscriptionTabId(key)) return key;
  return ALIASES[key] ?? DEFAULT_SUBSCRIPTION_TAB;
}

export function subscriptionTabHref(tab: SubscriptionTabId): string {
  const resolved = tab === "addons" ? "store" : tab;
  if (resolved === DEFAULT_SUBSCRIPTION_TAB) return SUBSCRIPTION_ROUTE;
  return `${SUBSCRIPTION_ROUTE}?tab=${resolved}`;
}

/** Map legacy APP destinations onto the subscription tab surface. */
export function legacyPathToSubscriptionTab(pathname: string): SubscriptionTabId | null {
  if (pathname.startsWith("/app/account/invoices")) return "invoices";
  if (pathname.startsWith("/app/settings/billing/invoice-details")) return "invoices";
  if (pathname.startsWith("/app/settings/modules")) return "store";
  if (pathname.startsWith("/app/license") || pathname.startsWith("/app/licenses")) return "license";
  if (pathname.startsWith("/app/settings/billing/packages")) return "store";
  if (pathname.startsWith("/app/settings/billing/payment-providers")) return "payment";
  if (pathname.startsWith("/app/settings/billing") && !pathname.includes("payment-providers")) {
    return "overview";
  }
  return null;
}
