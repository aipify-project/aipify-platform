/**
 * Canonical APP foundation route bindings (jobs 58–60).
 * Flat product menus share Faktura/Abonnement account routes.
 */

export const FOUNDATION_NAV_BINDINGS = {
  appHome: "/app",
  /** Shared workspace control center (all entitled modules + tickets). */
  workspaceDashboard: "/app/dashboard",
  softwareStore: "/app/explore",
  supportTickets: "/app/support/requests",
  /** Phase B thin hosts under APP — /partners remains available (no retirement). */
  salesPartnerOverview: "/app/sales-partner",
  salesPartnerProducts: "/app/sales-partner/products",
  salesPartnerSellers: "/app/sales-partner/sellers",
  salesPartnerCustomers: "/app/sales-partner/customers",
  /** Sales & commission tab (canonical); /commissions redirects here. */
  salesPartnerCommissions: "/app/sales-partner/sales",
  salesPartnerSales: "/app/sales-partner/sales",
  salesPartnerAcademy: "/app/sales-partner/academy",
  salesPartnerMaterials: "/app/sales-partner/materials",
  salesPartnerLinks: "/app/sales-partner/links",
  salesPartnerMarketing: "/app/sales-partner/marketing",
  salesPartnerMessages: "/app/sales-partner/messages",
  salesPartnerSettings: "/app/sales-partner/settings",
  /** Legacy settings deep link — redirects into Settings tab. */
  salesPartnerBranding: "/app/sales-partner/settings?tab=recruitment",
  kompisWebDashboard: "/app/website-kompis",
  kompisWebQa: "/app/website-kompis/feedback",
  kompisWebFaq: "/app/website-kompis/faq",
  kompisWebConnection: "/app/website-kompis/connection",
  kompisWebAppearance: "/app/website-kompis/appearance",
  /** Design Studio — premium themes gated by Design Pack entitlement. */
  kompisWebDesignStudio: "/app/website-kompis/design-studio",
  /**
   * Intelligent Page Studio — NL → editable website drafts (CMS).
   * Entitlement-gated in page/API (kompis_web / website_kompis). Not a parallel shell.
   */
  kompisWebPageStudio: "/app/website/page-studio",
  /** Authoritative answer quota / assigned plan read (not checkout). */
  kompisWebUsage: "/app/website-kompis/usage",
  kompisWebModules: "/app/software",
  kompisWebSettings: "/app/website-kompis/settings",
  kompisBedriftDashboard: "/app/kompis-bedrift",
  kompisBedriftEmployees: "/app/kompis-bedrift/employees",
  kompisBedriftDocuments: "/app/kompis-bedrift/documents",
  kompisBedriftFaq: "/app/kompis-bedrift/knowledge",
  kompisBedriftComms: "/app/kompis-bedrift/communications",
  kompisBedriftMeetings: "/app/kompis-bedrift/meetings",
  kompisBedriftModules: "/app/kompis-bedrift/modules",
  kompisBedriftConnection: "/app/kompis-bedrift/connection",
  kompisBedriftSettings: "/app/kompis-bedrift/settings",
  accountHome: "/app/account",
  accountProfile: "/app/profile",
  accountSubscription: "/app/account/subscription",
  accountInvoices: "/app/account/invoices",
  accountIntegrations: "/app/account/integrations",
  accountNotifications: "/app/account/notifications",
  /** Preserved operator — not primary nav; linked from Web settings/hub. */
  kompisOperatorPreserved: "/app/kompis",
  /** Legacy domain connection surface (linked from Web connection hub). */
  kompisWebDomainsLegacy: "/app/domains",
} as const;

export type FoundationNavBindingId = keyof typeof FOUNDATION_NAV_BINDINGS;
