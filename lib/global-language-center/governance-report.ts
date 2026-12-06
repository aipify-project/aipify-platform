/**
 * Global Language Center governance report — surface status from real coverage + leak scans.
 */

import type { CoverageScanResult } from "./coverage-types";
import { scanEnglishLeaks, type EnglishLeakHit } from "./english-leak-scan";
import {
  GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT,
  LANGUAGE_SURFACE_REGISTRY,
  type LanguageSurfaceId,
} from "./surface-registry";
import { GLOBAL_LOCALE_PRESENTATION_CONTRACT } from "./locale-presentation";
import { LOCALES } from "@/lib/i18n/config";

export type GovernanceSurfaceStatus = "complete" | "deviation" | "missing" | "partial";

export type GovernanceSurfaceRow = {
  id: LanguageSurfaceId;
  status: GovernanceSurfaceStatus;
  missingKeys: number;
  englishLeakHits: number;
  namespaces: readonly string[];
  sampleLeaks: EnglishLeakHit[];
  note: string | null;
};

export type LanguageGovernanceReport = {
  contractId: typeof GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT;
  presentationContractId: typeof GLOBAL_LOCALE_PRESENTATION_CONTRACT;
  generatedAt: string;
  surfaces: GovernanceSurfaceRow[];
  totals: {
    surfacesMonitored: number;
    surfacesWithDeviation: number;
    missingKeys: number;
    englishLeakHits: number;
  };
  englishLeaks: EnglishLeakHit[];
};

function statusForSurface(missingKeys: number, leakHits: number): GovernanceSurfaceStatus {
  if (missingKeys === 0 && leakHits === 0) return "complete";
  if (missingKeys > 0 && leakHits > 0) return "deviation";
  if (leakHits > 0) return "deviation";
  if (missingKeys > 0) return "missing";
  return "partial";
}

export function buildLanguageGovernanceReport(input: {
  coverage: CoverageScanResult;
  localesRoot?: string;
  locales?: readonly string[];
}): LanguageGovernanceReport {
  const locales = input.locales ?? (LOCALES as readonly string[]);
  const leakScan = scanEnglishLeaks({
    localesRoot: input.localesRoot,
    locales,
    surfaces: LANGUAGE_SURFACE_REGISTRY,
  });

  const surfaces: GovernanceSurfaceRow[] = LANGUAGE_SURFACE_REGISTRY.map((surface) => {
    const missingKeys = input.coverage.rows
      .filter((row) => surface.namespaces.includes(row.namespace) && row.localeId !== "en")
      .reduce((sum, row) => sum + row.missingKeys, 0);
    const surfaceLeaks = leakScan.hits.filter((hit) => hit.surfaceId === surface.id);
    const status = statusForSurface(missingKeys, surfaceLeaks.length);
    return {
      id: surface.id,
      status,
      missingKeys,
      englishLeakHits: surfaceLeaks.length,
      namespaces: surface.namespaces,
      sampleLeaks: surfaceLeaks.slice(0, 5),
      note:
        status === "complete"
          ? null
          : status === "deviation"
            ? "English leftovers and/or incomplete keys detected in monitored packs."
            : "Missing translation keys relative to English baseline.",
    };
  });

  const missingKeys = surfaces.reduce((sum, row) => sum + row.missingKeys, 0);
  const englishLeakHits = leakScan.hitCount;

  return {
    contractId: GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT,
    presentationContractId: GLOBAL_LOCALE_PRESENTATION_CONTRACT,
    generatedAt: new Date().toISOString(),
    surfaces,
    totals: {
      surfacesMonitored: surfaces.length,
      surfacesWithDeviation: surfaces.filter((s) => s.status !== "complete").length,
      missingKeys,
      englishLeakHits,
    },
    englishLeaks: leakScan.hits.slice(0, 100),
  };
}
