export type PlatformNavId =
  | "operationsOverview"
  | "buildHealthCenter"
  | "aosCore"
  | "companionPersonality"
  | "verifiedProviders"
  | "providerOnboarding"
  | "developerEcosystem"
  | "ecosystemCenter"
  | "businessPackRuntime"
  | "reliabilityOperations"
  | "changeOperations"
  | "platformHealth"
  | "masterEngineInventory"
  | "kompisAi"
  | "publishAndVerify"
  | "deployments"
  | "operationsAuditLogs"
  | "organizations"
  | "customerSuccess"
  | "commercialIntelligence"
  | "payments"
  | "sales"
  | "marketplace"
  | "growthPartners"
  | "knowledgeCenter"
  | "translationManagement"
  | "languageCenter"
  | "documentation"
  | "businessPacks"
  | "moduleRegistry"
  | "appStoreRevenue"
  | "productManagement"
  | "installationOversight"
  | "activityLogs"
  | "superRevision"
  | "superRoleAccess"
  | "governanceRecords"
  | "securityReviews"
  | "executive"
  | "executiveOperationsCenter"
  | "announcementCenter"
  | "communications"
  | "emailStudio"
  | "websiteKompisPlans"
  | "feedbackCenter"
  | "productRoadmapCenter"
  | "productReleaseCenter"
  | "platformKnowledgeEvolutionCenter"
  | "platformComplianceGovernanceCenter"
  | "platformPlaybookCenter"
  | "platformHealthOperationsCenter"
  | "platformAcademyStudio"
  | "overview"
  | "customers"
  | "customerLifecycle"
  | "customerSuccessOperations"
  | "subscriptions"
  | "licenses"
  | "billing"
  | "invoices"
  | "taxVerification"
  | "paymentOperations"
  | "paymentHealth"
  | "paymentAnalytics"
  | "subscriptionOperations"
  | "revenueOperations"
  | "paymentProviders"
  | "growthPartnerAttribution"
  | "commissions"
  | "sellersOverview"
  | "sellersPartners"
  | "sellersProducts"
  | "sellersCommissionRates"
  | "sellersAttribution"
  | "sellersAcademy"
  | "sellersMaterials"
  | "sellersLeadsSales"
  | "sellersSettlements"
  | "sellersMessages"
  | "sellersAudit"
  | "sellersSettings"
  | "installations"
  | "installEngine"
  | "updates"
  | "trust"
  | "impact"
  | "presencePilot"
  | "pilotOperations"
  | "pilotInstall"
  | "unonightPilot"
  | "metrics"
  | "marketingSeo"
  | "websiteIntelligence"
  | "websiteGovernance"
  | "websiteReleaseVerification"
  | "analyticsOverview"
  | "analyticsCustomerJourneys"
  | "analyticsProductOfAipify"
  | "stats"
  | "support"
  | "automations"
  | "intelligence"
  | "actions"
  | "skills"
  | "companionMarketplace"
  | "skillGovernancePipeline"
  | "system"
  | "controlCenter";

export type ActionNavId =
  | "pending"
  | "approved"
  | "executed"
  | "failed"
  | "templates"
  | "policies"
  | "logs";

export type ActionNavItem = {
  id: ActionNavId;
  href: string;
  labelKey: string;
};

export const ACTION_NAV: ActionNavItem[] = [
  { id: "pending", href: "/platform/actions", labelKey: "platform.actions.nav.pending" },
  { id: "approved", href: "/platform/actions/approved", labelKey: "platform.actions.nav.approved" },
  { id: "executed", href: "/platform/actions/executed", labelKey: "platform.actions.nav.executed" },
  { id: "failed", href: "/platform/actions/failed", labelKey: "platform.actions.nav.failed" },
  { id: "templates", href: "/platform/actions/templates", labelKey: "platform.actions.nav.templates" },
  { id: "policies", href: "/platform/actions/policies", labelKey: "platform.actions.nav.policies" },
  { id: "logs", href: "/platform/actions/logs", labelKey: "platform.actions.nav.logs" },
];

export type IntelligenceNavId =
  | "brain"
  | "decisionCenter"
  | "learningQueue"
  | "globalPatterns"
  | "selfHealing"
  | "settings"
  | "auditLog";

export type IntelligenceNavItem = {
  id: IntelligenceNavId;
  href: string;
  labelKey: string;
};

export const INTELLIGENCE_NAV: IntelligenceNavItem[] = [
  { id: "brain", href: "/platform/intelligence", labelKey: "platform.intelligence.nav.brain" },
  {
    id: "decisionCenter",
    href: "/platform/intelligence/decision-center",
    labelKey: "platform.intelligence.nav.decisionCenter",
  },
  {
    id: "learningQueue",
    href: "/platform/intelligence/learning-queue",
    labelKey: "platform.intelligence.nav.learningQueue",
  },
  {
    id: "globalPatterns",
    href: "/platform/intelligence/global-patterns",
    labelKey: "platform.intelligence.nav.globalPatterns",
  },
  {
    id: "selfHealing",
    href: "/platform/intelligence/self-healing",
    labelKey: "platform.intelligence.nav.selfHealing",
  },
  {
    id: "settings",
    href: "/platform/intelligence/settings",
    labelKey: "platform.intelligence.nav.settings",
  },
  {
    id: "auditLog",
    href: "/platform/intelligence/audit-log",
    labelKey: "platform.intelligence.nav.auditLog",
  },
];

export type AnalyticsNavId = "overview" | "customerJourneys" | "productOfAipify";

export type AnalyticsNavItem = {
  id: AnalyticsNavId;
  href: string;
  labelKey: string;
};

export const ANALYTICS_NAV: AnalyticsNavItem[] = [
  {
    id: "overview",
    href: "/platform/analytics",
    labelKey: "platform.analytics.nav.overview",
  },
  {
    id: "customerJourneys",
    href: "/platform/analytics/customer-journeys",
    labelKey: "platform.analytics.nav.customerJourneys",
  },
  {
    id: "productOfAipify",
    href: "/platform/analytics/product-of-aipify",
    labelKey: "platform.analytics.nav.productOfAipify",
  },
];

export type ProductNavId = "feedbackCenter" | "roadmapCenter" | "releaseCenter";

export type ProductNavItem = {
  id: ProductNavId;
  href: string;
  labelKey: string;
};

export type OperationsNavId = "playbooks" | "platformHealth" | "masterEngineInventory";

export type OperationsNavItem = {
  id: OperationsNavId;
  href: string;
  labelKey: string;
};

export const OPERATIONS_NAV: OperationsNavItem[] = [
  {
    id: "playbooks",
    href: "/platform/operations/playbooks",
    labelKey: "platform.operations.nav.playbooks",
  },
  {
    id: "platformHealth",
    href: "/platform/operations/platform-health",
    labelKey: "platform.operations.nav.platformHealth",
  },
  {
    id: "masterEngineInventory",
    href: "/platform/operations/master-engines",
    labelKey: "platform.operations.nav.masterEngineInventory",
  },
];

export type GovernanceNavId = "complianceCenter";

export type GovernanceNavItem = {
  id: GovernanceNavId;
  href: string;
  labelKey: string;
};

export const GOVERNANCE_NAV: GovernanceNavItem[] = [
  {
    id: "complianceCenter",
    href: "/platform/governance/compliance-center",
    labelKey: "platform.governance.nav.complianceCenter",
  },
];

export type KnowledgeNavId = "evolutionCenter";

export type KnowledgeNavItem = {
  id: KnowledgeNavId;
  href: string;
  labelKey: string;
};

export const KNOWLEDGE_NAV: KnowledgeNavItem[] = [
  {
    id: "evolutionCenter",
    href: "/platform/knowledge/evolution-center",
    labelKey: "platform.knowledge.nav.evolutionCenter",
  },
];

export const PRODUCT_NAV: ProductNavItem[] = [
  {
    id: "feedbackCenter",
    href: "/platform/product/feedback-center",
    labelKey: "platform.product.nav.feedbackCenter",
  },
  {
    id: "roadmapCenter",
    href: "/platform/product/roadmap-center",
    labelKey: "platform.product.nav.roadmapCenter",
  },
  {
    id: "releaseCenter",
    href: "/platform/product/release-center",
    labelKey: "platform.product.nav.releaseCenter",
  },
];

export type PlatformNavItem = {
  id: PlatformNavId;
  href: string;
  labelKey: string;
};

export const PLATFORM_ADMIN_NAV: PlatformNavItem[] = [
  { id: "operationsOverview", href: "/platform/operations/overview", labelKey: "platform.nav.operationsOverview" },
  { id: "buildHealthCenter", href: "/platform/operations/build-health", labelKey: "platform.nav.buildHealthCenter" },
  { id: "aosCore", href: "/platform/aos-core", labelKey: "platform.nav.aosCore" },
  {
    id: "companionPersonality",
    href: "/platform/companion/personality",
    labelKey: "platform.nav.companionPersonality",
  },
  {
    id: "verifiedProviders",
    href: "/platform/providers",
    labelKey: "platform.nav.verifiedProviders",
  },
  {
    id: "providerOnboarding",
    href: "/platform/provider-onboarding",
    labelKey: "platform.nav.providerOnboarding",
  },
  {
    id: "developerEcosystem",
    href: "/platform/developers",
    labelKey: "platform.nav.developerCenter",
  },
  {
    id: "ecosystemCenter",
    href: "/platform/ecosystem",
    labelKey: "platform.nav.ecosystemCenter",
  },
  {
    id: "businessPackRuntime",
    href: "/platform/business-pack-runtime",
    labelKey: "platform.nav.businessPackRuntime",
  },
  {
    id: "reliabilityOperations",
    href: "/platform/reliability",
    labelKey: "platform.nav.reliabilityOperations",
  },
  {
    id: "changeOperations",
    href: "/platform/change-operations",
    labelKey: "platform.nav.changeOperations",
  },
  { id: "platformHealth", href: "/platform/operations/platform-health", labelKey: "platform.nav.platformHealth" },
  {
    id: "masterEngineInventory",
    href: "/platform/operations/master-engines",
    labelKey: "platform.nav.masterEngineInventory",
  },
  { id: "kompisAi", href: "/platform/kompis-ai", labelKey: "platform.nav.kompisAi" },
  {
    id: "publishAndVerify",
    // Direct deployments URL — avoid /publish-verify → redirect hop that felt like navigation jump.
    href: "/platform/operations/deployments",
    labelKey: "platform.nav.publishAndVerify",
  },
  { id: "deployments", href: "/platform/operations/deployments", labelKey: "platform.nav.deployments" },
  { id: "operationsAuditLogs", href: "/platform/operations/audit-logs", labelKey: "platform.nav.operationsAuditLogs" },
  { id: "organizations", href: "/platform/customers", labelKey: "platform.nav.organizations" },
  { id: "customerSuccess", href: "/platform/customer-success", labelKey: "platform.nav.customerSuccess" },
  { id: "commercialIntelligence", href: "/platform/revenue", labelKey: "platform.nav.commercialIntelligence" },
  { id: "payments", href: "/platform/billing", labelKey: "platform.nav.payments" },
  {
    id: "sales",
    href: "/platform/billing/sales",
    labelKey: "platform.nav.sales",
  },
  { id: "marketplace", href: "/platform/skills", labelKey: "platform.nav.marketplace" },
  { id: "growthPartners", href: "/platform/pilot-operations", labelKey: "platform.nav.growthPartners" },
  { id: "knowledgeCenter", href: "/platform/knowledge/evolution-center", labelKey: "platform.nav.knowledgeCenter" },
  {
    id: "languageCenter",
    href: "/platform/language-center",
    labelKey: "platform.nav.languageCenter",
  },
  { id: "documentation", href: "/platform/knowledge/documentation", labelKey: "platform.nav.documentation" },
  { id: "businessPacks", href: "/platform/business-pack-factory", labelKey: "platform.nav.businessPacks" },
  { id: "moduleRegistry", href: "/platform/modules/registry", labelKey: "platform.nav.moduleRegistry" },
  { id: "appStoreRevenue", href: "/platform/store/revenue", labelKey: "platform.nav.appStoreRevenue" },
  { id: "productManagement", href: "/platform/sellers/products", labelKey: "platform.nav.productManagement" },
  { id: "installationOversight", href: "/platform/installations", labelKey: "platform.nav.installationOversight" },
  { id: "activityLogs", href: "/platform/governance/activity-logs", labelKey: "platform.nav.activityLogs" },
  {
    id: "superRevision",
    href: "/platform/governance/super-revision",
    labelKey: "platform.nav.superRevision",
  },
  {
    id: "superRoleAccess",
    href: "/platform/governance/role-access",
    labelKey: "platform.nav.superRoleAccess",
  },
  { id: "governanceRecords", href: "/platform/governance/compliance-center", labelKey: "platform.nav.governanceRecords" },
  { id: "securityReviews", href: "/platform/trust/security", labelKey: "platform.nav.securityReviews" },
  { id: "overview", href: "/platform", labelKey: "platform.nav.overview" },
  { id: "executive", href: "/platform/executive", labelKey: "platform.nav.executive" },
  {
    id: "executiveOperationsCenter",
    href: "/platform/executive/operations-center",
    labelKey: "platform.nav.executiveOperationsCenter",
  },
  {
    id: "communications",
    href: "/platform/communications",
    labelKey: "platform.nav.communications",
  },
  {
    id: "emailStudio",
    href: "/platform/communications/email-studio",
    labelKey: "platform.nav.emailStudio",
  },
  {
    id: "announcementCenter",
    href: "/platform/communications/announcement-center",
    labelKey: "platform.nav.announcementCenter",
  },
  {
    id: "websiteKompisPlans",
    href: "/platform/communications/website-kompis-plans",
    labelKey: "platform.nav.websiteKompisPlans",
  },
  {
    id: "feedbackCenter",
    href: "/platform/product/feedback-center",
    labelKey: "platform.nav.feedbackCenter",
  },
  {
    id: "productRoadmapCenter",
    href: "/platform/product/roadmap-center",
    labelKey: "platform.nav.productRoadmapCenter",
  },
  {
    id: "productReleaseCenter",
    href: "/platform/product/release-center",
    labelKey: "platform.nav.productReleaseCenter",
  },
  {
    id: "platformKnowledgeEvolutionCenter",
    href: "/platform/knowledge/evolution-center",
    labelKey: "platform.nav.platformKnowledgeEvolutionCenter",
  },
  {
    id: "platformComplianceGovernanceCenter",
    href: "/platform/governance/compliance-center",
    labelKey: "platform.nav.platformComplianceGovernanceCenter",
  },
  {
    id: "platformPlaybookCenter",
    href: "/platform/operations/playbooks",
    labelKey: "platform.nav.platformPlaybookCenter",
  },
  {
    id: "platformHealthOperationsCenter",
    href: "/platform/operations/platform-health",
    labelKey: "platform.nav.platformHealthOperationsCenter",
  },
  {
    id: "platformAcademyStudio",
    href: "/platform/academy",
    labelKey: "platform.nav.platformAcademyStudio",
  },
  {
    id: "customers",
    href: "/platform/customers",
    labelKey: "platform.nav.customers",
  },
  {
    id: "customerLifecycle",
    href: "/platform/customers/lifecycle-center",
    labelKey: "platform.nav.customerLifecycle",
  },
  {
    id: "customerSuccessOperations",
    href: "/platform/customers/success-operations",
    labelKey: "platform.nav.customerSuccessOperations",
  },
  {
    id: "subscriptions",
    href: "/platform/subscriptions",
    labelKey: "platform.nav.subscriptions",
  },
  {
    id: "licenses",
    href: "/platform/licenses",
    labelKey: "platform.nav.licenses",
  },
  {
    id: "billing",
    href: "/platform/billing",
    labelKey: "platform.nav.billing",
  },
  {
    id: "paymentOperations",
    href: "/platform/billing/payment-operations",
    labelKey: "platform.nav.paymentOperations",
  },
  {
    id: "paymentHealth",
    href: "/platform/billing/payment-health",
    labelKey: "platform.nav.paymentHealth",
  },
  {
    id: "paymentAnalytics",
    href: "/platform/billing/payment-analytics",
    labelKey: "platform.nav.paymentAnalytics",
  },
  {
    id: "subscriptionOperations",
    href: "/platform/billing/subscription-operations",
    labelKey: "platform.nav.subscriptionOperations",
  },
  {
    id: "revenueOperations",
    href: "/platform/billing/revenue-operations",
    labelKey: "platform.nav.revenueOperations",
  },
  {
    id: "invoices",
    href: "/platform/billing/invoices",
    labelKey: "platform.nav.invoices",
  },
  {
    id: "taxVerification",
    href: "/platform/billing/tax-verification",
    labelKey: "platform.nav.taxVerification",
  },
  {
    id: "paymentProviders",
    href: "/platform/payment-providers",
    labelKey: "platform.nav.paymentProviders",
  },
  {
    id: "growthPartnerAttribution",
    href: "/platform/billing/growth-partner-attribution",
    labelKey: "platform.nav.growthPartnerAttribution",
  },
  {
    id: "commissions",
    href: "/platform/sellers/commissions",
    labelKey: "platform.nav.commissions",
  },
  {
    id: "sellersOverview",
    href: "/platform/sellers",
    labelKey: "platform.nav.sellersOverview",
  },
  {
    id: "sellersPartners",
    href: "/platform/sellers/partners",
    labelKey: "platform.nav.sellersPartners",
  },
  {
    id: "sellersProducts",
    href: "/platform/sellers/products",
    labelKey: "platform.nav.sellersProducts",
  },
  {
    id: "sellersCommissionRates",
    href: "/platform/sellers/commission-rates",
    labelKey: "platform.nav.sellersCommissionRates",
  },
  {
    id: "sellersAttribution",
    href: "/platform/sellers/attribution",
    labelKey: "platform.nav.sellersAttribution",
  },
  {
    id: "sellersAcademy",
    href: "/platform/sellers/academy",
    labelKey: "platform.nav.sellersAcademy",
  },
  {
    id: "sellersMaterials",
    href: "/platform/sellers/materials",
    labelKey: "platform.nav.sellersMaterials",
  },
  {
    id: "sellersLeadsSales",
    href: "/platform/sellers/leads-sales",
    labelKey: "platform.nav.sellersLeadsSales",
  },
  {
    id: "sellersSettlements",
    href: "/platform/sellers/settlements",
    labelKey: "platform.nav.sellersSettlements",
  },
  {
    id: "sellersMessages",
    href: "/platform/sellers/messages",
    labelKey: "platform.nav.sellersMessages",
  },
  {
    id: "sellersAudit",
    href: "/platform/sellers/audit",
    labelKey: "platform.nav.sellersAudit",
  },
  {
    id: "sellersSettings",
    href: "/platform/sellers/settings",
    labelKey: "platform.nav.sellersSettings",
  },
  {
    id: "installations",
    href: "/platform/installations",
    labelKey: "platform.nav.installations",
  },
  {
    id: "installEngine",
    href: "/platform/install-engine",
    labelKey: "platform.nav.installEngine",
  },
  {
    id: "updates",
    href: "/platform/updates",
    labelKey: "platform.nav.updates",
  },
  {
    id: "trust",
    href: "/platform/trust",
    labelKey: "platform.nav.trust",
  },
  {
    id: "impact",
    href: "/platform/impact",
    labelKey: "platform.nav.impact",
  },
  {
    id: "presencePilot",
    href: "/platform/presence-pilot",
    labelKey: "platform.nav.presencePilot",
  },
  {
    id: "pilotOperations",
    href: "/platform/pilot-operations",
    labelKey: "platform.nav.pilotOperations",
  },
  {
    id: "pilotInstall",
    href: "/platform/install/unonight",
    labelKey: "platform.nav.pilotInstall",
  },
  {
    id: "unonightPilot",
    href: "/platform/unonight-pilot",
    labelKey: "platform.nav.unonightPilot",
  },
  {
    id: "metrics",
    href: "/platform/metrics",
    labelKey: "platform.nav.metrics",
  },
  {
    id: "websiteIntelligence",
    href: "/platform/website-intelligence",
    labelKey: "platform.nav.websiteIntelligence",
  },
  {
    id: "websiteGovernance",
    href: "/platform/website-governance",
    labelKey: "platform.nav.websiteGovernance",
  },
  {
    id: "websiteReleaseVerification",
    href: "/platform/website-verification",
    labelKey: "platform.nav.websiteReleaseVerification",
  },
  {
    id: "marketingSeo",
    href: "/platform/marketing/seo",
    labelKey: "platform.nav.marketingSeo",
  },
  {
    id: "analyticsOverview",
    href: "/platform/analytics",
    labelKey: "platform.nav.analyticsOverview",
  },
  {
    id: "analyticsCustomerJourneys",
    href: "/platform/analytics/customer-journeys",
    labelKey: "platform.nav.analyticsCustomerJourneys",
  },
  {
    id: "analyticsProductOfAipify",
    href: "/platform/analytics/product-of-aipify",
    labelKey: "platform.nav.analyticsProductOfAipify",
  },
  {
    id: "support",
    href: "/platform/support",
    labelKey: "platform.nav.support",
  },
  {
    id: "automations",
    href: "/platform/automations",
    labelKey: "platform.nav.automations",
  },
  {
    id: "intelligence",
    href: "/platform/intelligence",
    labelKey: "platform.nav.intelligence",
  },
  {
    id: "actions",
    href: "/platform/actions",
    labelKey: "platform.nav.actions",
  },
  {
    id: "skills",
    href: "/platform/skills",
    labelKey: "platform.nav.skillsMarketplace",
  },
  {
    id: "companionMarketplace",
    href: "/platform/companion-marketplace",
    labelKey: "platform.nav.companionMarketplace",
  },
  {
    id: "skillGovernancePipeline",
    href: "/platform/skills/governance",
    labelKey: "platform.nav.skillGovernancePipeline",
  },
  {
    id: "controlCenter",
    href: "/platform/control-center",
    labelKey: "platform.nav.controlCenter",
  },
  {
    id: "system",
    href: "/platform/system",
    labelKey: "platform.nav.system",
  },
];

export const PLATFORM_MOBILE_NAV_IDS: PlatformNavId[] = [
  "overview",
  "support",
  "organizations",
  "sellersOverview",
  "payments",
];

export function getPlatformActiveNavId(pathname: string): PlatformNavId {
  // Dashboard is active only on the Platform home path — never on /platform/*.
  if (pathname === "/platform" || pathname === "/platform/") return "overview";
  if (pathname.startsWith("/platform/aos-core")) return "aosCore";
  if (pathname.startsWith("/platform/companion/personality")) return "companionPersonality";
  if (pathname.startsWith("/platform/developers")) return "developerEcosystem";
  if (pathname.startsWith("/platform/ecosystem")) return "ecosystemCenter";
  if (pathname.startsWith("/platform/business-pack-runtime")) return "businessPackRuntime";
  if (pathname.startsWith("/platform/reliability")) return "reliabilityOperations";
  if (pathname.startsWith("/platform/change-operations")) return "changeOperations";
  if (pathname.startsWith("/platform/provider-onboarding")) return "providerOnboarding";
  if (pathname.startsWith("/platform/providers")) return "verifiedProviders";
  if (pathname.startsWith("/platform/operations/build-health")) return "buildHealthCenter";
  if (pathname.startsWith("/platform/operations/route-registry")) return "buildHealthCenter";
  // Drift Premium V2: child routes highlight the parent hub (not removed legacy nav ids).
  if (pathname.startsWith("/platform/kompis-ai")) return "kompisAi";
  if (
    pathname.startsWith("/platform/operations/publish-verify") ||
    pathname.startsWith("/platform/operations/deployments") ||
    pathname.startsWith("/platform/website-verification")
  ) {
    return "publishAndVerify";
  }
  // Deep-link compatibility: master-engines redirects into Control Center engines tab.
  if (pathname.startsWith("/platform/operations/master-engines")) {
    return "controlCenter";
  }
  if (
    pathname.startsWith("/platform/operations/overview") ||
    pathname.startsWith("/platform/operations/platform-health") ||
    pathname.startsWith("/platform/operations/audit-logs") ||
    pathname.startsWith("/platform/operations/playbooks") ||
    pathname.startsWith("/platform/installations") ||
    pathname.startsWith("/platform/unonight-pilot")
  ) {
    return "operationsOverview";
  }
  if (pathname.startsWith("/platform/operations")) return "operationsOverview";
  if (pathname.startsWith("/platform/customer-success")) return "customerSuccess";
  if (pathname.startsWith("/platform/revenue")) return "commercialIntelligence";
  if (pathname.startsWith("/platform/customers/success-operations")) return "customerSuccessOperations";
  if (pathname.startsWith("/platform/customers")) return "organizations";
  if (pathname.startsWith("/platform/billing/vat-engine")) return "taxVerification";
  if (pathname.startsWith("/platform/billing/tax-verification")) return "taxVerification";
  if (pathname.startsWith("/platform/billing/payment-operations")) return "paymentOperations";
  if (pathname.startsWith("/platform/billing/growth-partner-attribution")) {
    return "growthPartnerAttribution";
  }
  // Selgere simplification V1: all seller routes highlight the single sidebar entry.
  if (pathname.startsWith("/platform/sellers")) return "sellersOverview";
  if (pathname.startsWith("/platform/billing/commissions")) return "commissions";
  if (
    pathname.startsWith("/platform/billing/invoices") ||
    pathname.startsWith("/platform/billing/enterprise-invoices") ||
    pathname.startsWith("/platform/invoices")
  ) {
    return "invoices";
  }
  if (
    pathname.startsWith("/platform/billing/sales") ||
    pathname.startsWith("/platform/billing/license-purchases")
  ) {
    return "sales";
  }
  if (pathname.startsWith("/platform/billing/licenses")) return "licenses";
  if (pathname.startsWith("/platform/billing/business-packs")) return "businessPacks";
  if (pathname.startsWith("/platform/billing")) return "payments";
  if (pathname.startsWith("/platform/subscriptions")) return "subscriptions";
  if (pathname.startsWith("/platform/licenses")) return "licenses";
  if (pathname.startsWith("/platform/companion-marketplace")) return "marketplace";
  if (pathname.startsWith("/platform/skills")) return "marketplace";
  if (pathname.startsWith("/platform/pilot-operations")) return "growthPartners";
  if (pathname === "/platform/academy" || pathname.startsWith("/platform/academy/")) {
    return "platformAcademyStudio";
  }
  if (pathname.startsWith("/platform/language-center")) return "languageCenter";
  if (pathname.startsWith("/platform/knowledge/translation-management")) return "languageCenter";
  if (pathname.startsWith("/platform/communications/email-studio")) return "emailStudio";
  if (pathname.startsWith("/platform/knowledge/documentation")) return "documentation";
  if (pathname.startsWith("/platform/knowledge/evolution-center")) return "knowledgeCenter";
  if (pathname.startsWith("/platform/knowledge")) return "knowledgeCenter";
  if (pathname.startsWith("/platform/business-pack-factory")) return "businessPacks";
  if (pathname.startsWith("/platform/product/business-packs")) return "businessPacks";
  if (pathname.startsWith("/platform/modules/registry")) return "moduleRegistry";
  if (pathname.startsWith("/platform/store/revenue")) return "appStoreRevenue";
  if (pathname.startsWith("/platform/product/management")) return "productManagement";
  if (pathname.startsWith("/platform/communications/website-kompis-plans")) {
    return "websiteKompisPlans";
  }
  if (pathname.startsWith("/platform/communications/announcement-center")) {
    return "communications";
  }
  if (pathname === "/platform/communications" || pathname.startsWith("/platform/communications/")) {
    return "communications";
  }
  if (pathname.startsWith("/platform/product")) return "productManagement";
  if (pathname.startsWith("/platform/governance/activity-logs")) return "activityLogs";
  if (pathname.startsWith("/platform/governance/super-revision")) return "superRevision";
  if (pathname.startsWith("/platform/governance/role-access")) return "superRoleAccess";
  if (pathname.startsWith("/platform/governance/compliance-center")) return "governanceRecords";
  if (pathname.startsWith("/platform/governance")) return "governanceRecords";
  if (pathname.startsWith("/platform/trust/security")) return "securityReviews";
  if (pathname.startsWith("/platform/support")) return "support";
  if (pathname.startsWith("/platform/updates")) return "publishAndVerify";
  if (pathname.startsWith("/platform/trust")) return "trust";
  if (pathname.startsWith("/platform/impact")) return "impact";
  if (pathname.startsWith("/platform/presence-pilot")) return "presencePilot";
  if (pathname.startsWith("/platform/pilot-operations")) return "pilotOperations";
  if (pathname.startsWith("/platform/install/unonight")) return "pilotInstall";
  if (pathname.startsWith("/platform/analytics/product-of-aipify")) return "analyticsProductOfAipify";
  if (pathname.startsWith("/platform/analytics/customer-journeys")) return "analyticsCustomerJourneys";
  if (pathname === "/platform/analytics" || pathname.startsWith("/platform/analytics/")) {
    if (pathname.includes("product-of-aipify")) return "analyticsProductOfAipify";
    return pathname.includes("customer-journeys") ? "analyticsCustomerJourneys" : "analyticsOverview";
  }
  if (pathname.startsWith("/platform/website-intelligence")) return "websiteIntelligence";
  if (pathname.startsWith("/platform/website-governance")) return "websiteGovernance";
  if (pathname.startsWith("/platform/marketing/seo")) return "marketingSeo";
  if (pathname.startsWith("/platform/metrics")) return "metrics";
  if (pathname.startsWith("/platform/stats")) return "metrics";
  if (pathname.startsWith("/platform/support")) return "support";
  if (pathname.startsWith("/platform/automations")) return "automations";
  if (pathname.startsWith("/platform/intelligence")) return "intelligence";
  if (pathname.startsWith("/platform/actions")) return "actions";
  if (pathname.startsWith("/platform/skills/governance")) return "skillGovernancePipeline";
  if (pathname.startsWith("/platform/skills")) return "skills";
  if (pathname.startsWith("/platform/companion-marketplace")) return "companionMarketplace";
  if (pathname.startsWith("/platform/control-center")) return "controlCenter";
  if (pathname.startsWith("/platform/system")) return "system";
  // Never fall back to Dashboard for unknown /platform/* paths.
  return "operationsOverview";
}

export function getOperationsActiveNavId(pathname: string): OperationsNavId {
  if (pathname.startsWith("/platform/operations/platform-health")) return "platformHealth";
  // Drift hub child id remains masterEngineInventory; main sidebar uses controlCenter.
  if (pathname.startsWith("/platform/operations/master-engines")) return "masterEngineInventory";
  return "playbooks";
}

export function getGovernanceActiveNavId(_pathname: string): GovernanceNavId {
  return "complianceCenter";
}

export function getKnowledgeActiveNavId(pathname: string): KnowledgeNavId {
  return "evolutionCenter";
}

export function getProductActiveNavId(pathname: string): ProductNavId {
  if (pathname.startsWith("/platform/product/release-center")) return "releaseCenter";
  if (pathname.startsWith("/platform/product/roadmap-center")) return "roadmapCenter";
  return "feedbackCenter";
}

export function getAnalyticsActiveNavId(pathname: string): AnalyticsNavId {
  if (pathname.startsWith("/platform/analytics/product-of-aipify")) return "productOfAipify";
  if (pathname.startsWith("/platform/analytics/customer-journeys")) return "customerJourneys";
  if (pathname === "/platform/analytics" || pathname.startsWith("/platform/analytics/")) return "overview";
  return "customerJourneys";
}

export function getActionActiveNavId(pathname: string): ActionNavId {
  if (pathname.startsWith("/platform/actions/approved")) return "approved";
  if (pathname.startsWith("/platform/actions/executed")) return "executed";
  if (pathname.startsWith("/platform/actions/failed")) return "failed";
  if (pathname.startsWith("/platform/actions/templates")) return "templates";
  if (pathname.startsWith("/platform/actions/policies")) return "policies";
  if (pathname.startsWith("/platform/actions/logs")) return "logs";
  return "pending";
}

export function getIntelligenceActiveNavId(pathname: string): IntelligenceNavId {
  if (pathname.startsWith("/platform/intelligence/decision-center")) return "decisionCenter";
  if (pathname.startsWith("/platform/intelligence/learning-queue")) return "learningQueue";
  if (pathname.startsWith("/platform/intelligence/global-patterns")) return "globalPatterns";
  if (pathname.startsWith("/platform/intelligence/self-healing")) return "selfHealing";
  if (pathname.startsWith("/platform/intelligence/settings")) return "settings";
  if (pathname.startsWith("/platform/intelligence/audit-log")) return "auditLog";
  return "brain";
}
