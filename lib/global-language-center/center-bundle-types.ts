/**
 * Client-safe Language Center bundle types (no Node filesystem / coverage scan).
 */

import type { CoverageScanResult } from "./coverage-types";
import type { GLOBAL_LANGUAGE_CENTER_CONTRACT } from "./contract";
import type { listDraftLocales, listHistory } from "./draft-store";
import type { getGscReadOnlyStatus } from "./gsc-readiness";
import type { getGlobalLocaleDefinitions } from "./locale-registry";
import type { getGlobalMarketDefinitions } from "./market-registry";
import type { buildSeoReadinessReport } from "./seo-readiness";
import type { buildPublicSeoInventory } from "./seo-inventory";
import type { LANGUAGE_CENTER_TABS } from "./tabs";
import type { TRANSLATION_ADAPTER_POLICY } from "./translation-adapter";
import type {
  TRANSLATION_PROVIDER_MODEL_CARDS,
  TRANSLATION_PROVIDER_POLICY,
} from "./translation-provider";
import type { AGENT5_SHARED_LOCALE_CONTRACT } from "./translation-status";
import type { LanguageGovernanceReport } from "./governance-report";

export type LanguageCenterBundle = {
  contract: typeof GLOBAL_LANGUAGE_CENTER_CONTRACT;
  agent5: typeof AGENT5_SHARED_LOCALE_CONTRACT;
  tabs: typeof LANGUAGE_CENTER_TABS;
  generatedAt: string;
  languages: ReturnType<typeof getGlobalLocaleDefinitions>;
  drafts: ReturnType<typeof listDraftLocales>;
  markets: ReturnType<typeof getGlobalMarketDefinitions>;
  coverage: CoverageScanResult;
  governance: LanguageGovernanceReport;
  seo: ReturnType<typeof buildSeoReadinessReport>;
  seoInventory: ReturnType<typeof buildPublicSeoInventory>;
  gsc: ReturnType<typeof getGscReadOnlyStatus>;
  history: ReturnType<typeof listHistory>;
  gates: {
    paidTranslationAllowed: false;
    gscWritesAllowed: false;
    canonicalMigrationAllowed: false;
    emailSendAllowed: false;
    durablePersistenceRequiresYes: true;
  };
  translationPolicy: typeof TRANSLATION_ADAPTER_POLICY;
  translationProvider: {
    policy: typeof TRANSLATION_PROVIDER_POLICY;
    models: typeof TRANSLATION_PROVIDER_MODEL_CARDS;
    estimatedUsdPer1000: number;
  };
};
