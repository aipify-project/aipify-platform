import type { CustomerCatalogLabels } from "./labels";
import { CUSTOMER_CATALOG_ROUTE, type CatalogInterval, type CatalogProduct } from "./model";
import type { AipifyStatusIconId } from "@/lib/design/icons/status-icons";

export const STORE_PRODUCT_TABS = ["overview", "features", "pricing", "integrations", "security", "faq"] as const;
export type StoreProductTab = (typeof STORE_PRODUCT_TABS)[number];

export function getStoreProductTab(value: unknown): StoreProductTab {
  return STORE_PRODUCT_TABS.find((tab) => tab === value) ?? "overview";
}

export function catalogHref({
  category = "all",
  interval = null,
  product,
  tab,
}: {
  category?: string;
  interval?: CatalogInterval | null;
  product?: string;
  tab?: StoreProductTab;
} = {}): string {
  const params = new URLSearchParams();
  if (category !== "all") params.set("category", category);
  if (interval) params.set("interval", interval);
  if (product) {
    params.set("product", product);
    if (tab && tab !== "overview") params.set("tab", tab);
  }
  const query = params.toString();
  return query ? `${CUSTOMER_CATALOG_ROUTE}?${query}` : CUSTOMER_CATALOG_ROUTE;
}

export function formatCatalogPrice(amount: number, currency: string, locale: string): string | null {
  if (!Number.isFinite(amount) || amount < 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return null;
  }
}

export function catalogIntervalLabel(interval: CatalogInterval, labels: CustomerCatalogLabels): string {
  if (interval === "one_time") return `${labels.oneTime} · ${labels.perWebsite}`;
  return interval === "year" ? labels.perYear : labels.perMonth;
}

export function catalogProductStatus(
  product: Pick<CatalogProduct, "state" | "lifetime">,
  labels: CustomerCatalogLabels,
): { status: AipifyStatusIconId; label: string } {
  if (product.state === "active") {
    return { status: "status.active", label: product.lifetime ? labels.stateLifetime : labels.stateActive };
  }
  // Booking / Rental and other release-gated cards may honestly say "coming soon".
  // Never fold unknown into not_licensed — entitlement read failures stay unknown.
  if (product.state === "coming_later") {
    return { status: "status.inactive", label: labels.stateComingLater };
  }
  if (product.state === "not_licensed") {
    return { status: "status.inactive", label: labels.stateNotLicensed };
  }
  return { status: "status.unknown", label: labels.stateUnknown };
}
