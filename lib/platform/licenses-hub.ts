/**
 * Platform License Center hub — six tabs over existing licenses read contracts.
 * No license mutations. Masked keys only. Commercial products ≠ tenant_modules.
 */

export type LicensesHubTabId =
  | "overview"
  | "register"
  | "entitlements"
  | "installations"
  | "domains"
  | "history";

export type LicensesHubTab = {
  id: LicensesHubTabId;
  href: string;
  labelKey: string;
  icon: "layout-dashboard" | "shield-check" | "package" | "monitor" | "globe" | "history";
};

export const LICENSES_HUB_BASE = "/platform/licenses";

export const LICENSES_HUB_TABS: readonly LicensesHubTab[] = [
  {
    id: "overview",
    href: "/platform/licenses",
    labelKey: "platform.licensesHub.tabs.overview",
    icon: "layout-dashboard",
  },
  {
    id: "register",
    href: "/platform/licenses/register",
    labelKey: "platform.licensesHub.tabs.register",
    icon: "shield-check",
  },
  {
    id: "entitlements",
    href: "/platform/licenses/entitlements",
    labelKey: "platform.licensesHub.tabs.entitlements",
    icon: "package",
  },
  {
    id: "installations",
    href: "/platform/licenses/installations",
    labelKey: "platform.licensesHub.tabs.installations",
    icon: "monitor",
  },
  {
    id: "domains",
    href: "/platform/licenses/domains",
    labelKey: "platform.licensesHub.tabs.domains",
    icon: "globe",
  },
  {
    id: "history",
    href: "/platform/licenses/history",
    labelKey: "platform.licensesHub.tabs.history",
    icon: "history",
  },
] as const;

export const LICENSES_CUSTOMERS_HREF = "/platform/customers";

/**
 * Lineage for the historical “143 activated services” screenshot observation.
 * Source: get_platform_portal_licenses_overview → services.active_count
 * = count(tenant_modules) where enabled and status in (enabled, active).
 * Unit: technical module rows — not commercial products (Kompis Web / Sales Partner / Design Pack).
 */
export const LICENSE_ACTIVATED_SERVICES_LINEAGE = {
  rpc: "get_platform_portal_licenses_overview",
  field: "services.active_count",
  unit: "tenant_modules_enabled_rows",
  isCommercialProductCount: false,
  commercialMetric: "verified_product_activations via customer-product-truth",
  note: "Do not hardcode 143 or 2. Unknown = unavailable; verified empty = 0.",
} as const;

export function getLicensesHubActiveTabId(pathname: string): LicensesHubTabId {
  if (pathname.startsWith("/platform/licenses/register")) return "register";
  if (pathname.startsWith("/platform/licenses/entitlements")) return "entitlements";
  if (pathname.startsWith("/platform/licenses/installations")) return "installations";
  if (pathname.startsWith("/platform/licenses/domains")) return "domains";
  if (pathname.startsWith("/platform/licenses/history")) return "history";
  return "overview";
}

export function shouldShowLicensesHubTabs(pathname: string): boolean {
  if (pathname === "/platform/licenses") return true;
  if (pathname.startsWith("/platform/licenses/register")) return true;
  if (pathname.startsWith("/platform/licenses/entitlements")) return true;
  if (pathname.startsWith("/platform/licenses/installations")) return true;
  if (pathname.startsWith("/platform/licenses/domains")) return true;
  if (pathname.startsWith("/platform/licenses/history")) return true;
  return false;
}
