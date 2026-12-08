/**
 * Per-product Academy exam configuration (client-safe — no answer keys).
 *
 * POLICY (flagged in INVENTORY RESULT — do not activate unpublished courses without owner YES):
 *  - Kompis Web: approved 15-from-25 with retake rotation (PR #356).
 *  - Bedrift + Sales Partner: proposed 20-from-20 (all questions), 80% pass (16/20).
 *    No disjoint retake rotation until bank grows ≥25 or owner picks another model.
 */
import {
  CSP_KOMPIS_BEDRIFT_COURSE_KEY,
  CSP_KOMPIS_WEB_COURSE_KEY,
  CSP_SALES_PARTNER_COURSE_KEY,
  type CspAcademyCourseKey,
  type CspAcademyProductId,
} from "./types";
import {
  CSP_EXAM_CORE_COUNT,
  CSP_EXAM_MIN_BANK_SIZE,
  CSP_EXAM_QUESTION_COUNT,
  CSP_EXAM_ROTATING_COUNT,
  CSP_EXAM_VARIANT_COUNT,
} from "./exam-selection";

export type CspExamSelectionMode = "web_rotation_v1" | "all_questions_v1";

export type CspAcademyExamMode = "practice" | "certification";

export type CspAcademyRetakePolicy = {
  /** When true, retakes use a new variant/order (Web rotation or reshuffle). */
  readonly rotateOnRetake: boolean;
  /** null = unlimited (subject to product rules). */
  readonly maxAttempts: number | null;
  /** Hours to wait between certification attempts; 0 = immediate. */
  readonly cooldownHours: number;
};

export type CspAcademyExamConfig = {
  readonly productId: CspAcademyProductId;
  readonly courseKey: CspAcademyCourseKey;
  /** True only when Core course may be treated as live certification (Web today). */
  readonly certificationLive: boolean;
  /** Practice scoring allowed without issuing certificates. */
  readonly practiceAllowed: boolean;
  readonly selectionMode: CspExamSelectionMode;
  readonly questionsPerAttempt: number;
  readonly minBankSize: number;
  readonly passScorePct: number;
  readonly shuffleOptions: boolean;
  readonly retake: CspAcademyRetakePolicy;
  readonly variantIdPrefix: string;
  /** Owner-visible conflict note when selection differs from Web rotation. */
  readonly policyNote: string | null;
};

const DEFAULT_RETAKE: CspAcademyRetakePolicy = {
  rotateOnRetake: true,
  maxAttempts: null,
  cooldownHours: 0,
};

export const CSP_ACADEMY_EXAM_CONFIGS: Readonly<Record<CspAcademyProductId, CspAcademyExamConfig>> = {
  kompis_web: {
    productId: "kompis_web",
    courseKey: CSP_KOMPIS_WEB_COURSE_KEY,
    certificationLive: true,
    practiceAllowed: true,
    selectionMode: "web_rotation_v1",
    questionsPerAttempt: CSP_EXAM_QUESTION_COUNT,
    minBankSize: CSP_EXAM_MIN_BANK_SIZE,
    passScorePct: 80,
    shuffleOptions: true,
    retake: DEFAULT_RETAKE,
    variantIdPrefix: "kw_exam",
    policyNote: null,
  },
  kompis_bedrift: {
    productId: "kompis_bedrift",
    courseKey: CSP_KOMPIS_BEDRIFT_COURSE_KEY,
    certificationLive: false,
    practiceAllowed: true,
    selectionMode: "all_questions_v1",
    questionsPerAttempt: 20,
    minBankSize: 20,
    passScorePct: 80,
    shuffleOptions: true,
    retake: DEFAULT_RETAKE,
    variantIdPrefix: "kb_exam",
    policyNote:
      "Proposed 20/20 all-questions; no retake rotation of 5 until bank ≥25 or owner YES on alternate model. Draft — no official certificates.",
  },
  sales_partner: {
    productId: "sales_partner",
    courseKey: CSP_SALES_PARTNER_COURSE_KEY,
    certificationLive: false,
    practiceAllowed: true,
    selectionMode: "all_questions_v1",
    questionsPerAttempt: 20,
    minBankSize: 20,
    passScorePct: 80,
    shuffleOptions: true,
    retake: DEFAULT_RETAKE,
    variantIdPrefix: "sp_exam",
    policyNote:
      "Proposed 20/20 all-questions; Core product_key sales_partner missing from csp_sales_products seed — SQL YES required before publish. Draft — no official certificates.",
  },
};

/** Official certification requires a live published course; practice never issues certificates. */
export function resolveAcademyExamMode(
  config: CspAcademyExamConfig,
  requested: CspAcademyExamMode | string | null | undefined,
): CspAcademyExamMode {
  const mode = requested === "practice" || requested === "certification" ? requested : "certification";
  if (mode === "certification" && !config.certificationLive) {
    return "practice";
  }
  if (mode === "practice" && !config.practiceAllowed) {
    return "certification";
  }
  return mode;
}

export function getAcademyExamConfig(productId: string): CspAcademyExamConfig | null {
  if (productId === "kompis_web" || productId === "kompis_bedrift" || productId === "sales_partner") {
    return CSP_ACADEMY_EXAM_CONFIGS[productId];
  }
  return null;
}

export function getAcademyExamConfigByCourseKey(courseKey: string): CspAcademyExamConfig | null {
  for (const config of Object.values(CSP_ACADEMY_EXAM_CONFIGS)) {
    if (config.courseKey === courseKey) return config;
  }
  return null;
}

/** Documents the Web rotation constants for callers that need the approved math. */
export const CSP_WEB_ROTATION_CONSTANTS = {
  coreCount: CSP_EXAM_CORE_COUNT,
  rotatingCount: CSP_EXAM_ROTATING_COUNT,
  variantCount: CSP_EXAM_VARIANT_COUNT,
  questionCount: CSP_EXAM_QUESTION_COUNT,
  minBankSize: CSP_EXAM_MIN_BANK_SIZE,
} as const;
