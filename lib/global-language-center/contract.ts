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

/**
 * Permanent shared Core contract — single authoritative language registry.
 * All current and future modules must consume this surface. Do not invent
 * module-local hardcoded active language lists.
 *
 * Bootstrap codes: lib/i18n/config.ts (LOCALES)
 * Dynamic catalog: getGlobalLocaleDefinitions / listKnowledgeActiveLocales
 * Durable overlay (after owner YES): platform_language_definitions + LANGUAGE_CENTER_RPC
 * Competing SQL enablement tables (e.g. aipify_locale_registry) remain FORBIDDEN.
 */
export const GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH = {
  id: "GLOBAL_LANGUAGE_CENTER_SINGLE_SOURCE_OF_TRUTH",
  permanent: true,
  featureOwner: "PLATFORM ADMIN",
  coordinatingAgents: ["agent_1", "agent_2", "agent_7"] as const,
  knowledgeConsumer: "agent_5_kompis",
  authoritativeModules: [
    "lib/i18n/config.ts",
    "lib/i18n/customer-active-locale-registry.ts",
    "lib/i18n/public-locales.ts",
    "lib/global-language-center/locale-registry.ts",
    "lib/platform-knowledge-evolution/admin/knowledge-locale-registry.ts",
    "lib/platform-kompis/locale-contract.ts",
  ] as const,
  consumerApis: [
    "getGlobalLocaleDefinitions",
    "listPublishedGlobalLocales",
    "listKnowledgeActiveLocales",
    "listKnowledgeActiveLocaleIds",
    "listKnowledgeTranslationTargetLocales",
    "listAuthoritativeEnabledLocalesForFaq",
  ] as const,
  durableRpcs: [
    "get_platform_language_center_bundle",
    "upsert_platform_language_definition",
    "upsert_platform_translation_unit",
    "publish_platform_translation_version",
  ] as const,
  forbidden: [
    "module_local_hardcoded_active_language_arrays",
    "competing_sql_locale_enablement_registry",
    "automatic_paid_translation",
    "automatic_publication",
    "production_sql_apply_without_owner_yes",
  ] as const,
  paidTranslationRequiresOwnerYes: true,
  automaticPublicationForbidden: true,
  frozenWebsiteKompisPublicChainPreserved: true,
} as const;
