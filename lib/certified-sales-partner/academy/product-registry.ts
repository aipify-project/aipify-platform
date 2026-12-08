/**
 * CSP Academy — product → bank / exam config registry (client-safe banks only).
 * Answer keys stay in server-only modules.
 */
import { getAcademyExamConfig, type CspAcademyExamConfig } from "./exam-config";
import {
  KOMPIS_BEDRIFT_QUESTION_BANK,
  KOMPIS_BEDRIFT_QUESTION_IDS,
} from "./kompis-bedrift-question-bank";
import {
  KOMPIS_WEB_QUESTION_BANK,
  KOMPIS_WEB_QUESTION_IDS,
} from "./kompis-web-question-bank";
import {
  SALES_PARTNER_QUESTION_BANK,
  SALES_PARTNER_QUESTION_IDS,
} from "./sales-partner-question-bank";
import type { CspAcademyExamQuestion, CspAcademyProductId } from "./types";

export type CspAcademyProductBundle = {
  readonly productId: CspAcademyProductId;
  readonly config: CspAcademyExamConfig;
  readonly bank: readonly CspAcademyExamQuestion[];
  readonly questionIds: readonly string[];
};

const BUNDLES: Readonly<Record<CspAcademyProductId, CspAcademyProductBundle>> = {
  kompis_web: {
    productId: "kompis_web",
    config: getAcademyExamConfig("kompis_web")!,
    bank: KOMPIS_WEB_QUESTION_BANK,
    questionIds: KOMPIS_WEB_QUESTION_IDS,
  },
  kompis_bedrift: {
    productId: "kompis_bedrift",
    config: getAcademyExamConfig("kompis_bedrift")!,
    bank: KOMPIS_BEDRIFT_QUESTION_BANK,
    questionIds: KOMPIS_BEDRIFT_QUESTION_IDS,
  },
  sales_partner: {
    productId: "sales_partner",
    config: getAcademyExamConfig("sales_partner")!,
    bank: SALES_PARTNER_QUESTION_BANK,
    questionIds: SALES_PARTNER_QUESTION_IDS,
  },
};

export function resolveAcademyProduct(productKey: string): CspAcademyProductBundle | null {
  if (productKey === "kompis_web" || productKey === "kompis_bedrift" || productKey === "sales_partner") {
    return BUNDLES[productKey];
  }
  return null;
}

export function resolveAcademyProductByCourseKey(courseKey: string): CspAcademyProductBundle | null {
  for (const bundle of Object.values(BUNDLES)) {
    if (bundle.config.courseKey === courseKey) return bundle;
  }
  return null;
}
