/**
 * Approved seller personal + company workspace destinations in APP.
 * Reuses existing /app/sales-partner hosts — no parallel portal.
 */

import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { AppPortalNavItem } from "@/lib/app-portal/nav-config";

/** Fixed personal seller destinations (always available when seller-authorized). */
export const SELLER_PERSONAL_NAV: AppPortalNavItem[] = [
  {
    id: "salesPartnerSellerOverview",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerOverview,
    labelKey: "customerApp.portalStructure.nav.salesPartnerSellerOverview",
  },
  {
    id: "salesPartnerPartnerMarketplace",
    href: "/app/partner-marketplace",
    labelKey: "customerApp.portalStructure.nav.salesPartnerPartnerMarketplace",
  },
  {
    id: "salesPartnerMyApplications",
    href: "/app/sales-partner/sellers?tab=applications",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyApplications",
  },
  {
    id: "salesPartnerSellerProfile",
    href: FOUNDATION_NAV_BINDINGS.accountProfile,
    labelKey: "customerApp.portalStructure.nav.salesPartnerSellerProfile",
  },
  {
    id: "salesPartnerSellerNotifications",
    href: "/app/sales-partner/notifications",
    labelKey: "customerApp.portalStructure.nav.salesPartnerSellerNotifications",
  },
  {
    id: "salesPartnerSellerHelp",
    href: "/app/sales-partner/help",
    labelKey: "customerApp.portalStructure.nav.salesPartnerSellerHelp",
  },
];

/**
 * Company-scoped seller workspace (one open company menu at a time in the shell).
 * Maps to existing seller pages — not a separate product store.
 */
export const SELLER_COMPANY_WORKSPACE_NAV: AppPortalNavItem[] = [
  {
    id: "salesPartnerWorkspaceOverview",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerOverview,
    labelKey: "customerApp.portalStructure.nav.salesPartnerOverview",
  },
  {
    id: "salesPartnerMyProducts",
    href: "/app/sales-partner/my-products",
    labelKey: "customerApp.portalStructure.nav.salesPartnerProducts",
  },
  {
    id: "salesPartnerMyLinks",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerLinks,
    labelKey: "customerApp.portalStructure.nav.salesPartnerLinks",
  },
  {
    id: "salesPartnerMySalesPage",
    href: "/app/sales-partner/sales-page",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMySalesPage",
  },
  {
    id: "salesPartnerMyLeads",
    href: "/app/sales-partner/leads",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyLeads",
  },
  {
    id: "salesPartnerMyCustomers",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerCustomers,
    labelKey: "customerApp.portalStructure.nav.salesPartnerCustomers",
  },
  {
    id: "salesPartnerMyPipeline",
    href: "/app/sales-partner/pipeline",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyPipeline",
  },
  {
    id: "salesPartnerMyCommissions",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerCommissions,
    labelKey: "customerApp.portalStructure.nav.salesPartnerCommissions",
  },
  {
    id: "salesPartnerMyPayouts",
    href: `${FOUNDATION_NAV_BINDINGS.accountProfile}?tab=payout`,
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyPayouts",
  },
  {
    id: "salesPartnerMyAcademy",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerAcademy,
    labelKey: "customerApp.portalStructure.nav.salesPartnerAcademy",
  },
  {
    id: "salesPartnerMyCertificates",
    href: "/app/sales-partner/certificates",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyCertificates",
  },
  {
    id: "salesPartnerMyTools",
    href: "/app/sales-partner/tools",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyTools",
  },
  {
    id: "salesPartnerMyMaterials",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerMaterials,
    labelKey: "customerApp.portalStructure.nav.salesPartnerMaterials",
  },
  {
    id: "salesPartnerMyEmailTemplates",
    href: "/app/sales-partner/email-templates",
    labelKey: "customerApp.portalStructure.nav.salesPartnerMyEmailTemplates",
  },
  {
    id: "salesPartnerMyMessages",
    href: FOUNDATION_NAV_BINDINGS.salesPartnerMessages,
    labelKey: "customerApp.portalStructure.nav.salesPartnerMessages",
  },
];

/** Fixed APP sidebar footer entries above Kundeforhold. */
export const APP_FIXED_FOOTER_NAV = {
  partnerMarketplace: {
    id: "partnerMarketplace",
    href: "/app/partner-marketplace",
    labelKey: "shell.sidebar.partnerMarketplace",
  },
  sellAipify: {
    id: "sellAipify",
    href: "/app/sell-aipify",
    labelKey: "shell.sidebar.sellAipify",
  },
} as const;
