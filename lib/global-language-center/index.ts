/**
 * Global Language Translation Market SEO Center — Agent 3 Core surface.
 * Feature owner: PLATFORM ADMIN
 */

export * from "./types";
export * from "./native-display";
export * from "./companion-naming";
export * from "./locale-registry";
export * from "./market-registry";
export * from "./dimensions";
export * from "./translation-status";
export * from "./translation-adapter";
export * from "./email-locale";

export const GLOBAL_LANGUAGE_CENTER_CONTRACT = {
  featureOwner: "PLATFORM ADMIN",
  agentOwner: "agent_3_communication_language",
  uiOwner: "agent_2_app_platform_ui",
  knowledgeOwner: "agent_5_kompis",
  canonicalDocRoutes: {
    documented: "/platform/language-center",
    currentStub: "/platform/knowledge/translation-management",
    superAdmin: "/super/language-administration",
  },
  tabs: ["languages", "translations", "markets_seo", "history"] as const,
  competingSqlLocaleRegistryForbidden: true,
  paidTranslationRequiresOwnerYes: true,
  gscWritesRequireOwnerYes: true,
  canonicalUrlMigrationRequiresOwnerYes: true,
} as const;
