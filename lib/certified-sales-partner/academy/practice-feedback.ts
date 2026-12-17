/**
 * SERVER-ONLY — practice quiz feedback after the learner confirms an answer.
 * Never import from client components. Never used for official certification grading responses.
 * (No `server-only` import — keep unit-testable with other Academy server modules.)
 */
import { KOMPIS_BEDRIFT_RATIONALES } from "./kompis-bedrift-rationales";
import { SALES_PARTNER_RATIONALES } from "./sales-partner-rationales";
import { getAnswerKeyForQuestions } from "./answer-keys";
import { lessonsForAcademyProduct } from "./product-presentation";
import { pickLocale, type CspAcademyProductId, type CspExamOptionId } from "./types";
import { resolveAcademyProduct } from "./product-registry";

const RATIONALE_MAPS: Partial<
  Record<CspAcademyProductId, Readonly<Record<string, { rationale: import("./types").CspLocaleBlock; source: string }>>>
> = {
  kompis_bedrift: KOMPIS_BEDRIFT_RATIONALES,
  sales_partner: SALES_PARTNER_RATIONALES,
};

export type PracticeCheckResult = {
  readonly correct: boolean;
  readonly correctOptionId: CspExamOptionId;
  readonly explanation: string;
  readonly sourceRef: string | null;
};

/**
 * Grades a single practice answer and returns explanation text.
 * Fail closed when the product/question is unknown or practice is not allowed.
 */
export function checkPracticeAnswer(input: {
  productId: CspAcademyProductId;
  questionId: string;
  selectedOptionId: string;
  locale: string;
}): PracticeCheckResult | { error: string } {
  const product = resolveAcademyProduct(input.productId);
  if (!product) return { error: "product_exam_not_available" };
  if (!product.config.practiceAllowed) return { error: "practice_not_allowed" };

  const inBank = product.bank.some((q) => q.id === input.questionId);
  if (!inBank) return { error: "question_not_found" };

  let key: Record<string, string>;
  try {
    key = getAnswerKeyForQuestions([input.questionId], input.productId);
  } catch {
    return { error: "answer_key_unavailable" };
  }

  const correctOptionId = key[input.questionId] as CspExamOptionId | undefined;
  if (!correctOptionId) return { error: "answer_key_unavailable" };

  const selected = String(input.selectedOptionId).toLowerCase();
  const correct = selected === correctOptionId;
  const mapped = RATIONALE_MAPS[input.productId]?.[input.questionId];
  if (mapped) {
    return {
      correct,
      correctOptionId,
      explanation: pickLocale(mapped.rationale, input.locale),
      sourceRef: mapped.source,
    };
  }

  const question = product.bank.find((q) => q.id === input.questionId);
  const lesson = lessonsForAcademyProduct(input.productId).find((l) => l.id === question?.lessonId);
  const lessonTitle = lesson ? pickLocale(lesson.title, input.locale) : null;
  const correctOption = question?.options.find((o) => o.id === correctOptionId);
  const correctText = correctOption ? pickLocale(correctOption.text, input.locale) : correctOptionId;

  const explanation = lessonTitle
    ? `Correct answer: ${correctText}. Review the lesson “${lessonTitle}” for the full explanation.`
    : `Correct answer: ${correctText}.`;

  return {
    correct,
    correctOptionId,
    explanation,
    sourceRef: null,
  };
}
