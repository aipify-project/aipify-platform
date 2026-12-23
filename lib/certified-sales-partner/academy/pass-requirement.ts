/**
 * Pass-requirement snapshot math for seller certificates.
 * Prefer the exam-session rule locked when the official attempt was issued.
 */

import { academyPassCorrectCount } from "./product-presentation";

export type AcademyPassRequirementSnapshot = {
  passCorrect: number;
  total: number;
  pct: number;
  source: "session_snapshot";
};

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function academyPassRequirementFromLockedRule(input: {
  lockedPassScore: unknown;
  lockedExamQuestionCount: unknown;
}): AcademyPassRequirementSnapshot | null {
  const total = finiteNumber(input.lockedExamQuestionCount);
  const pct = finiteNumber(input.lockedPassScore);
  if (total === null || pct === null) return null;
  if (total <= 0 || pct < 0 || pct > 100) return null;
  return {
    passCorrect: academyPassCorrectCount(total, pct),
    total: Math.floor(total),
    pct,
    source: "session_snapshot",
  };
}
