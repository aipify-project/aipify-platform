/**
 * Product-aware Academy presentation helpers (client-safe).
 * Counts and labels come from exam config + locale product names — no hardcoded Web-only UI.
 */
import { KOMPIS_BEDRIFT_LESSONS } from "./kompis-bedrift-lessons";
import { KOMPIS_WEB_LESSONS } from "./kompis-web-lessons";
import { academyProductDisplayName } from "./product-labels";
import { CSP_ACADEMY_EXAM_CONFIGS, getAcademyExamConfig } from "./exam-config";
import { SALES_PARTNER_LESSONS } from "./sales-partner-lessons";
import type { CspAcademyLesson, CspAcademyProductId } from "./types";

export type AcademyProductPresentation = {
  readonly productId: CspAcademyProductId;
  readonly productName: string;
  readonly questionsPerAttempt: number;
  readonly passScorePct: number;
  /** Minimum correct answers required (ceil of threshold × total). */
  readonly passCorrect: number;
  readonly certificationLive: boolean;
  readonly practiceAllowed: boolean;
  readonly lessons: readonly CspAcademyLesson[];
};

export function academyPassCorrectCount(questionsPerAttempt: number, passScorePct: number): number {
  const total = Math.max(0, Math.floor(questionsPerAttempt));
  const pct = Math.max(0, Math.min(100, passScorePct));
  if (total === 0) return 0;
  return Math.ceil((total * pct) / 100);
}

export function lessonsForAcademyProduct(productId: CspAcademyProductId): readonly CspAcademyLesson[] {
  if (productId === "kompis_bedrift") return KOMPIS_BEDRIFT_LESSONS;
  if (productId === "sales_partner") return SALES_PARTNER_LESSONS;
  return KOMPIS_WEB_LESSONS;
}

export function buildAcademyProductPresentation(
  productId: CspAcademyProductId,
  locale: string,
): AcademyProductPresentation {
  const config = getAcademyExamConfig(productId) ?? CSP_ACADEMY_EXAM_CONFIGS.kompis_web;
  return {
    productId,
    productName: academyProductDisplayName(productId, locale),
    questionsPerAttempt: config.questionsPerAttempt,
    passScorePct: config.passScorePct,
    passCorrect: academyPassCorrectCount(config.questionsPerAttempt, config.passScorePct),
    certificationLive: config.certificationLive,
    practiceAllowed: config.practiceAllowed,
    lessons: lessonsForAcademyProduct(productId),
  };
}

/** Academy product tabs that are customer-visible (exclude unpublished tracks). */
export const ACADEMY_VISIBLE_PRODUCT_TABS: readonly CspAcademyProductId[] = [
  "kompis_web",
  "kompis_bedrift",
  "sales_partner",
];

export function isAcademyProductTab(value: string): value is CspAcademyProductId {
  return value === "kompis_web" || value === "kompis_bedrift" || value === "sales_partner";
}
