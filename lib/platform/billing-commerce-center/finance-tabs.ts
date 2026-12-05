/**
 * Finance Center V1 — eight primary tabs + secondary under active tab.
 * Deep-link routes preserved; no parallel finance system.
 */
import type { BillingCommerceNavItem } from "./config";

export type FinanceCenterTabId =
  | "overview"
  | "sales"
  | "invoices"
  | "payments"
  | "subscriptions"
  | "tax"
  | "accounting"
  | "settings";

export type FinanceCenterSecondaryId = string;

export type FinanceCenterSecondaryItem = {
  id: FinanceCenterSecondaryId;
  href: string;
  labelKey: string;
};

export type FinanceCenterPrimaryTab = {
  id: FinanceCenterTabId;
  href: string;
  labelKey: string;
  icon: BillingCommerceNavItem["icon"];
  secondary: FinanceCenterSecondaryItem[];
};

export const FINANCE_CENTER_TABS: FinanceCenterPrimaryTab[] = [
  {
    id: "overview",
    href: "/platform/billing",
    labelKey: "platform.billingCommerceCenter.tabs.overview",
    icon: "chart-column",
    secondary: [],
  },
  {
    id: "sales",
    href: "/platform/billing/sales",
    labelKey: "platform.billingCommerceCenter.tabs.sales",
    icon: "key",
    secondary: [
      {
        id: "salesAll",
        href: "/platform/billing/sales",
        labelKey: "platform.billingCommerceCenter.secondary.salesAll",
      },
      {
        id: "domainLicenses",
        href: "/platform/billing/domain-licenses",
        labelKey: "platform.billingCommerceCenter.nav.domainLicenses",
      },
      {
        id: "licenses",
        href: "/platform/billing/licenses",
        labelKey: "platform.billingCommerceCenter.nav.licenses",
      },
    ],
  },
  {
    id: "invoices",
    href: "/platform/billing/invoices",
    labelKey: "platform.billingCommerceCenter.tabs.invoices",
    icon: "receipt",
    secondary: [
      {
        id: "invoicesAll",
        href: "/platform/billing/invoices",
        labelKey: "platform.billingCommerceCenter.secondary.invoicesAll",
      },
      {
        id: "enterpriseInvoices",
        href: "/platform/billing/enterprise-invoices",
        labelKey: "platform.billingCommerceCenter.secondary.enterpriseInvoices",
      },
      {
        id: "creditNotes",
        href: "/platform/billing/disputes",
        labelKey: "platform.billingCommerceCenter.secondary.creditNotes",
      },
    ],
  },
  {
    id: "payments",
    href: "/platform/billing/payment-operations",
    labelKey: "platform.billingCommerceCenter.tabs.payments",
    icon: "wallet",
    secondary: [
      {
        id: "paymentControl",
        href: "/platform/billing/payment-operations",
        labelKey: "platform.billingCommerceCenter.secondary.paymentControl",
      },
      {
        id: "paymentProviders",
        href: "/platform/billing/payment-providers",
        labelKey: "platform.billingCommerceCenter.nav.paymentProviders",
      },
      {
        id: "billingProfiles",
        href: "/platform/billing/profiles",
        labelKey: "platform.billingCommerceCenter.nav.billingProfiles",
      },
      {
        id: "paymentHealth",
        href: "/platform/billing/payment-health",
        labelKey: "platform.billingCommerceCenter.secondary.paymentHealth",
      },
      {
        id: "disputes",
        href: "/platform/billing/disputes",
        labelKey: "platform.billingCommerceCenter.nav.disputes",
      },
      {
        id: "activationControl",
        href: "/platform/billing/revenue-operations",
        labelKey: "platform.billingCommerceCenter.secondary.activationControl",
      },
    ],
  },
  {
    id: "subscriptions",
    href: "/platform/billing/subscriptions",
    labelKey: "platform.billingCommerceCenter.tabs.subscriptions",
    icon: "file-check",
    secondary: [
      {
        id: "subscriptionsAll",
        href: "/platform/billing/subscriptions",
        labelKey: "platform.billingCommerceCenter.secondary.subscriptionsAll",
      },
      {
        id: "subscriptionOperations",
        href: "/platform/billing/subscription-operations",
        labelKey: "platform.billingCommerceCenter.secondary.subscriptionOperations",
      },
    ],
  },
  {
    id: "tax",
    href: "/platform/billing/vat-engine",
    labelKey: "platform.billingCommerceCenter.tabs.tax",
    icon: "calculator",
    secondary: [
      {
        id: "vatEngine",
        href: "/platform/billing/vat-engine",
        labelKey: "platform.billingCommerceCenter.nav.vatEngine",
      },
      {
        id: "taxRules",
        href: "/platform/billing/tax-rules",
        labelKey: "platform.billingCommerceCenter.nav.taxRules",
      },
      {
        id: "taxVerification",
        href: "/platform/billing/tax-verification",
        labelKey: "platform.billingCommerceCenter.secondary.taxVerification",
      },
    ],
  },
  {
    id: "accounting",
    href: "/platform/billing/reports",
    labelKey: "platform.billingCommerceCenter.tabs.accounting",
    icon: "landmark",
    secondary: [
      {
        id: "reports",
        href: "/platform/billing/reports",
        labelKey: "platform.billingCommerceCenter.nav.reports",
      },
      {
        id: "accountingExport",
        href: "/platform/billing/accounting-export",
        labelKey: "platform.billingCommerceCenter.nav.accountingExport",
      },
      {
        id: "accountingIntegration",
        href: "/platform/billing/accounting-integration",
        labelKey: "platform.billingCommerceCenter.nav.accountingIntegration",
      },
    ],
  },
  {
    id: "settings",
    href: "/platform/billing/settings",
    labelKey: "platform.billingCommerceCenter.tabs.settings",
    icon: "link",
    secondary: [
      {
        id: "settingsOverview",
        href: "/platform/billing/settings",
        labelKey: "platform.billingCommerceCenter.secondary.settingsOverview",
      },
      {
        id: "billingProfilesSettings",
        href: "/platform/billing/profiles",
        labelKey: "platform.billingCommerceCenter.nav.billingProfiles",
      },
      {
        id: "customerIdentity",
        href: "/platform/billing/customer-identity",
        labelKey: "platform.billingCommerceCenter.nav.customerIdentity",
      },
    ],
  },
];

export function getFinanceCenterTab(id: FinanceCenterTabId): FinanceCenterPrimaryTab | undefined {
  return FINANCE_CENTER_TABS.find((tab) => tab.id === id);
}

export function getFinanceCenterActiveTabId(pathname: string): FinanceCenterTabId {
  if (pathname === "/platform/billing" || pathname === "/platform/billing/") return "overview";
  if (pathname.startsWith("/platform/billing/settings")) return "settings";
  if (
    pathname.startsWith("/platform/billing/sales") ||
    pathname.startsWith("/platform/billing/license-purchases") ||
    pathname.startsWith("/platform/billing/domain-licenses") ||
    pathname.startsWith("/platform/billing/licenses")
  ) {
    return "sales";
  }
  if (
    pathname.startsWith("/platform/billing/invoices") ||
    pathname.startsWith("/platform/billing/enterprise-invoices")
  ) {
    return "invoices";
  }
  if (
    pathname.startsWith("/platform/billing/payment-operations") ||
    pathname.startsWith("/platform/billing/payment-providers") ||
    pathname.startsWith("/platform/billing/payment-health") ||
    pathname.startsWith("/platform/billing/payment-analytics") ||
    pathname.startsWith("/platform/billing/profiles") ||
    pathname.startsWith("/platform/billing/revenue-operations") ||
    pathname.startsWith("/platform/billing/disputes")
  ) {
    // Credit notes secondary lives under invoices; disputes also under payments.
    // Prefer invoices when coming from enterprise credit-note context is ambiguous —
    // /disputes defaults to payments (mandate: refusjoner under Betalinger).
    return "payments";
  }
  if (
    pathname.startsWith("/platform/billing/subscriptions") ||
    pathname.startsWith("/platform/billing/subscription-operations")
  ) {
    return "subscriptions";
  }
  if (
    pathname.startsWith("/platform/billing/vat-engine") ||
    pathname.startsWith("/platform/billing/tax-rules") ||
    pathname.startsWith("/platform/billing/tax-verification")
  ) {
    return "tax";
  }
  if (
    pathname.startsWith("/platform/billing/reports") ||
    pathname.startsWith("/platform/billing/accounting-export") ||
    pathname.startsWith("/platform/billing/accounting-integration")
  ) {
    return "accounting";
  }
  if (pathname.startsWith("/platform/billing/customer-identity")) return "settings";
  if (pathname.startsWith("/platform/billing/growth-partner-attribution")) return "sales";
  if (pathname.startsWith("/platform/billing/business-packs")) return "sales";
  return "overview";
}

export function getFinanceCenterActiveSecondaryId(
  pathname: string,
  tabId: FinanceCenterTabId,
): string | null {
  const tab = getFinanceCenterTab(tabId);
  if (!tab || tab.secondary.length === 0) return null;

  // Longest href match wins (avoid /billing matching everything).
  const ranked = [...tab.secondary].sort((a, b) => b.href.length - a.href.length);
  for (const item of ranked) {
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return item.id;
  }
  return tab.secondary[0]?.id ?? null;
}
