export const GLOBAL_LANGUAGE_CENTER_CONTRACT = {
  featureOwner: "PLATFORM ADMIN",
  agentOwner: "agent_3_communication_language",
  uiOwner: "agent_3_communication_language",
  knowledgeOwner: "agent_5_kompis",
  canonicalDocRoutes: {
    documented: "/platform/language-center",
    legacyStub: "/platform/knowledge/translation-management",
    superAdmin: "/super/language-administration",
  },
  tabs: ["languages", "governance", "translations", "markets_seo", "history"] as const,
  competingSqlLocaleRegistryForbidden: true,
  paidTranslationRequiresOwnerYes: true,
  gscWritesRequireOwnerYes: true,
  canonicalUrlMigrationRequiresOwnerYes: true,
} as const;
