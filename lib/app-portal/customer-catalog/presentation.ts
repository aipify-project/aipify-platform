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

export type CatalogAvailabilityTone =
  | "available"
  | "active"
  | "coming_later"
  | "unknown"
  | "paused"
  | "expired";

export type CatalogAvailabilityPresentation = {
  status: AipifyStatusIconId;
  label: string;
  tone: CatalogAvailabilityTone;
};

/**
 * Catalog publication status — separate from purchase eligibility and workspace license details.
 * Unowned published products with open checkout → Available.
 * Unowned published products with closed checkout → purchase-closed label.
 * Owned → Active license (or paused/expired when known).
 * Never fold unknown into Available (would invent ownership).
 */
export function catalogProductStatus(
  product: Pick<CatalogProduct, "state" | "lifetime" | "checkoutEnabled">,
  labels: CustomerCatalogLabels,
  options?: { licenseStatus?: string | null },
): CatalogAvailabilityPresentation {
  if (product.state === "active") {
    const service = (options?.licenseStatus ?? "").trim().toLowerCase();
    if (service === "paused" || service === "payment_paused") {
      return {
        status: "status.suspended",
        label: labels.statePaused,
        tone: "paused",
      };
    }
    if (service === "expired" || service === "cancelled" || service === "canceled") {
      return {
        status: "status.expired",
        label: labels.stateExpired,
        tone: "expired",
      };
    }
    return {
      status: "status.active",
      label: product.lifetime ? labels.stateLifetime : labels.stateActive,
      tone: "active",
    };
  }
  // Keep Coming soon only when the model still marks coming_later (ops-gated).
  if (product.state === "coming_later") {
    return { status: "status.inactive", label: labels.stateComingLater, tone: "coming_later" };
  }
  if (product.state === "not_licensed") {
    if (!product.checkoutEnabled) {
      return {
        status: "status.inactive",
        label: labels.purchaseClosed,
        tone: "coming_later",
      };
    }
    return { status: "status.success", label: labels.stateAvailable, tone: "available" };
  }
  return { status: "status.unknown", label: labels.stateUnknown, tone: "unknown" };
}
