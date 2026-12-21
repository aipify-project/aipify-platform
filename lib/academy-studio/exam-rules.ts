/**
 * Configurable Academy exam rules. No issuer has a hardcoded question count
 * or pass mark. 0% is an explicit valid threshold, not a missing value.
 */

export type AcademyExamRuleInput = {
  questionCount: unknown;
  passMark: unknown;
};

export type AcademyExamRules = {
  questionCount: number;
  passMark: number;
};

export type AcademyExamRuleError =
  | "question_count_required"
  | "question_count_invalid"
  | "pass_mark_required"
  | "pass_mark_invalid"
  | "bank_too_small";

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseAcademyExamQuestionCount(value: unknown): number | null {
  const parsed = asFiniteNumber(value);
  if (parsed == null) return null;
  if (!Number.isInteger(parsed) || parsed < 1) return null;
  return parsed;
}

export function parseAcademyPassMark(value: unknown): number | null {
  const parsed = asFiniteNumber(value);
  if (parsed == null) return null;
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) return null;
  return parsed;
}

export function academyRequiredCorrectCount(questionCount: number, passMark: number): number {
  const total = Math.max(0, Math.floor(questionCount));
  const pct = Math.max(0, Math.min(100, Math.floor(passMark)));
  if (total < 1) return 0;
  return Math.ceil((total * pct) / 100);
}

export function validateAcademyExamRules(
  input: AcademyExamRuleInput,
  options?: { bankSize?: number; requireBank?: boolean },
): { ok: true; rules: AcademyExamRules } | { ok: false; error: AcademyExamRuleError } {
  if (input.questionCount == null || input.questionCount === "") {
    return { ok: false, error: "question_count_required" };
  }
  const questionCount = parseAcademyExamQuestionCount(input.questionCount);
  if (questionCount == null) return { ok: false, error: "question_count_invalid" };

  if (input.passMark == null || input.passMark === "") {
    return { ok: false, error: "pass_mark_required" };
  }
  const passMark = parseAcademyPassMark(input.passMark);
  if (passMark == null) return { ok: false, error: "pass_mark_invalid" };

  if (options?.requireBank) {
    const bankSize = Math.max(0, Math.floor(options.bankSize ?? 0));
    if (bankSize < questionCount) return { ok: false, error: "bank_too_small" };
  }

  return { ok: true, rules: { questionCount, passMark } };
}

export function academyExamCompleted(answeredCount: number, questionCount: number): boolean {
  return questionCount > 0 && answeredCount >= questionCount;
}

export function academyExamPassed(input: {
  correct: number;
  questionCount: number;
  passMark: number;
  answeredCount: number;
}): boolean {
  if (!academyExamCompleted(input.answeredCount, input.questionCount)) return false;
  return input.correct >= academyRequiredCorrectCount(input.questionCount, input.passMark);
}
