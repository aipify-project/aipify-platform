/**
 * Client-safe coverage types (no Node filesystem).
 */

import type { TranslationUnitRecord } from "./types";

export type LocaleCoverageRow = {
  localeId: string;
  namespace: string;
  baselineKeys: number;
  presentKeys: number;
  missingKeys: number;
  completenessPct: number;
};

export type CoverageScanResult = {
  scannedAt: string;
  baselineLocale: "en";
  rows: LocaleCoverageRow[];
  staleUnits: TranslationUnitRecord[];
  totalsByLocale: Array<{
    localeId: string;
    baselineKeys: number;
    presentKeys: number;
    missingKeys: number;
    completenessPct: number;
  }>;
};
