/**
 * Platform Kundesenter hub — horizontal tabs over existing customer routes.
 * Sidebar keeps Organizations + Customer Success; hub tabs add Overview,
 * Suspended, and Archive for one continuous workspace.
 */

export type CustomersHubTabId =
  | "overview"
  | "organizations"
  | "users"
  | "customerSuccess"
  | "suspended"
  | "archive";

export type CustomersHubTab = {
  id: CustomersHubTabId;
  href: string;
  labelKey: string;
  icon: "layout-dashboard" | "building-2" | "users" | "heart-handshake" | "ban" | "archive";
};

export const CUSTOMERS_HUB_TABS: readonly CustomersHubTab[] = [
  {
    id: "overview",
    href: "/platform/customers/overview",
    labelKey: "platform.customersHub.tabs.overview",
    icon: "layout-dashboard",
  },
  {
    id: "organizations",
    href: "/platform/customers",
    labelKey: "platform.customersHub.tabs.organizations",
    icon: "building-2",
  },
  {
    id: "users",
    href: "/platform/customers/users",
    labelKey: "platform.customersHub.tabs.users",
    icon: "users",
  },
  {
    id: "customerSuccess",
    href: "/platform/customer-success",
    labelKey: "platform.customersHub.tabs.customerSuccess",
    icon: "heart-handshake",
  },
  {
    id: "suspended",
    href: "/platform/customers/suspended",
    labelKey: "platform.customersHub.tabs.suspended",
    icon: "ban",
  },
  {
    id: "archive",
    href: "/platform/customers/archive",
    labelKey: "platform.customersHub.tabs.archive",
    icon: "archive",
  },
] as const;

export const CUSTOMERS_SUPPORT_HREF = "/platform/support";
export const CUSTOMERS_CREATE_HREF = "/platform/customers/new";
export const CUSTOMERS_LICENSE_CENTER_HREF = "/platform/licenses";

/** Page size for client-side organization register pagination. */
export const CUSTOMERS_REGISTER_PAGE_SIZE = 25;

/** KPI definitions for Overview — scope is non-platform customer organizations. */
export const CUSTOMERS_KPI_DEFINITIONS = [
  {
    id: "customerOrganizations",
    counts: "organizations",
    source: "operating customer lifecycle rows from get_platform_portal_customers",
    excludes: "platform/is_platform companies, CSP partner identities as customers, test/internal fixtures",
  },
  {
    id: "activeSubscriptions",
    counts: "subscriptions",
    source: "get_platform_portal_dashboard.active_subscriptions",
    excludes: "users, licenses, partner applications",
  },
  {
    id: "trialingSubscriptions",
    counts: "subscriptions",
    source: "dashboard payment_status_summary.trialing",
    excludes: "customer.status alone without subscription trialing",
  },
  {
    id: "paymentAttention",
    counts: "subscriptions",
    source: "dashboard payment_status_summary.past_due",
    excludes: "speculative churn scores",
  },
  {
    id: "requiresFollowUp",
    counts: "organizations",
    source: "operating customer lifecycle requiresAttention + success overview",
    excludes: "missing-data treated as risk",
  },
  {
    id: "openSupport",
    counts: "support_cases",
    source: "dashboard open_support_workload / per-customer openSupportCount",
    excludes: "internal communications",
  },
] as const;

export function getCustomersHubActiveTabId(pathname: string): CustomersHubTabId {
  if (pathname.startsWith("/platform/customers/overview")) return "overview";
  if (pathname.startsWith("/platform/customers/users")) return "users";
  if (pathname.startsWith("/platform/customers/suspended")) return "suspended";
  if (pathname.startsWith("/platform/customers/archive")) return "archive";
  if (
    pathname === "/platform/customer-success" ||
    pathname.startsWith("/platform/customer-success/")
  ) {
    return "customerSuccess";
  }
  return "organizations";
}

/** Hub tabs on the five primary Kundesenter surfaces only. */
export function shouldShowCustomersHubTabs(pathname: string): boolean {
  if (pathname === "/platform/customers/overview") return true;
  if (pathname === "/platform/customers/users") return true;
  if (pathname === "/platform/customers") return true;
  if (pathname === "/platform/customer-success") return true;
  if (pathname === "/platform/customers/suspended") return true;
  if (pathname === "/platform/customers/archive") return true;
  return false;
}

export function isCustomersHubPath(pathname: string): boolean {
  return shouldShowCustomersHubTabs(pathname);
}
