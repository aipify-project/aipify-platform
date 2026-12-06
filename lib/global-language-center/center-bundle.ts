/**
 * Language Center read model for Platform Admin UI + API.
 * Server/API leaf — imports coverage scanner; do not pull into client chunks.
 */

import { AGENT5_SHARED_LOCALE_CONTRACT } from "./translation-status";
import { GLOBAL_LANGUAGE_CENTER_CONTRACT } from "./contract";
import { getGlobalLocaleDefinitions } from "./locale-registry";
import { getGlobalMarketDefinitions } from "./market-registry";
import { listDraftLocales, listHistory } from "./draft-store";
import { scanLocaleCoverage } from "./coverage";
import { buildLanguageGovernanceReport } from "./governance-report";
import { buildSeoReadinessReport } from "./seo-readiness";
import { LANGUAGE_CENTER_TABS } from "./tabs";
import { TRANSLATION_ADAPTER_POLICY } from "./translation-adapter";
import { buildPublicSeoInventory } from "./seo-inventory";
import { getGscReadOnlyStatus } from "./gsc-readiness";
import {
  TRANSLATION_PROVIDER_MODEL_CARDS,
  TRANSLATION_PROVIDER_POLICY,
  estimatePaidCostPer1000Entries,
} from "./translation-provider";
import type { LanguageCenterBundle } from "./center-bundle-types";

export type { LanguageCenterBundle } from "./center-bundle-types";

export function buildLanguageCenterBundle(): LanguageCenterBundle {
  const drafts = listDraftLocales();
  const languages = getGlobalLocaleDefinitions({
    metadataLocales: drafts.map((d) => ({
      id: d.id,
      bcp47: d.bcp47,
      displayName: d.displayName,
      nativeName: d.nativeName,
      direction: d.direction,
      fallbackLocaleId: d.fallbackLocaleId,
      status: d.status,
      customerActive: d.customerActive,
      publicEnabled: d.publicEnabled,
      flagSrc: d.flagSrc,
      flagEmoji: d.flagEmoji,
      sortOrder: d.sortOrder,
    })),
  });

  const coverage = scanLocaleCoverage();

  return {
    contract: GLOBAL_LANGUAGE_CENTER_CONTRACT,
    agent5: AGENT5_SHARED_LOCALE_CONTRACT,
    tabs: LANGUAGE_CENTER_TABS,
    generatedAt: new Date().toISOString(),
    languages,
    drafts,
    markets: getGlobalMarketDefinitions(),
    coverage,
    governance: buildLanguageGovernanceReport({ coverage }),
    seo: buildSeoReadinessReport({
      localeOptions: {
        metadataLocales: drafts.map((d) => ({
          id: d.id,
          bcp47: d.bcp47,
          displayName: d.displayName,
          nativeName: d.nativeName,
          status: d.status,
        })),
      },
    }),
    history: listHistory(50),
    seoInventory: buildPublicSeoInventory(),
    gsc: getGscReadOnlyStatus(),
    gates: {
      paidTranslationAllowed: false,
      gscWritesAllowed: false,
      canonicalMigrationAllowed: false,
      emailSendAllowed: false,
      durablePersistenceRequiresYes: true,
    },
    translationPolicy: TRANSLATION_ADAPTER_POLICY,
    translationProvider: {
      policy: TRANSLATION_PROVIDER_POLICY,
      models: TRANSLATION_PROVIDER_MODEL_CARDS,
      estimatedUsdPer1000: estimatePaidCostPer1000Entries().estimatedUsdPer1000,
    },
  };
}
