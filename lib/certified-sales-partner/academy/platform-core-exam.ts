/**
 * SERVER-ONLY: platform Academy exams prefer complete Core question banks.
 * Until Core stores prompts, the current issued TS bank remains the exam source.
 */
import "server-only";
import type { CspExamOptionId } from "./types";
import { corePositionToLocalQuestionIdForProduct, localQuestionIdToCorePosition } from "./core-mapping";
import {
  loadCorePublicExamQuestions,
  loadPublishedCoreCourse,
} from "./core-question-bank";
import { parseCompanyQuestionRef } from "./core-question-parse";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { answerKeyCorrect } from "./core-question-parse";

export type PlatformCorePublicQuestion = {
  id: string;
  prompt: string;
  options: { id: CspExamOptionId; text: string }[];
};

export async function loadCompletePlatformCoreExam(input: {
  courseKey: string;
  productKey: string;
  locale: string;
  expectedBankSize: number;
}): Promise<{
  courseId: string;
  questions: PlatformCorePublicQuestion[];
} | null> {
  const course = await loadPublishedCoreCourse({ courseKey: input.courseKey });
  if (!course) return null;
  const coreQuestions = await loadCorePublicExamQuestions(course.id, input.locale);
  if (coreQuestions.length < input.expectedBankSize || coreQuestions.length === 0) {
    return null;
  }
  const questions: PlatformCorePublicQuestion[] = [];
  for (const row of coreQuestions) {
    const ref = parseCompanyQuestionRef(row.id);
    const localId =
      ref.position != null
        ? corePositionToLocalQuestionIdForProduct(input.productKey, ref.position)
        : null;
    if (!localId) return null;
    questions.push({
      id: localId,
      prompt: row.prompt,
      options: row.options,
    });
  }
  if (questions.length !== coreQuestions.length) return null;
  return { courseId: course.id, questions };
}

export async function loadPlatformCoreAnswerKey(
  courseId: string,
  productKey: string,
  questionIds: readonly string[],
): Promise<Record<string, string> | null> {
  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("csp_academy_questions")
    .select("position, answer_key")
    .eq("course_id", courseId);
  if (error || !Array.isArray(data)) return null;
  const byPosition = new Map<number, string>();
  for (const row of data) {
    const position = typeof row.position === "number" ? row.position : 0;
    const correct = answerKeyCorrect(row.answer_key);
    if (position > 0 && correct) byPosition.set(position, correct);
  }
  const out: Record<string, string> = {};
  for (const id of questionIds) {
    const position = localQuestionIdToCorePosition(id);
    const correct = position != null ? byPosition.get(position) : undefined;
    if (!correct) return null;
    out[id] = correct;
  }
  return out;
}

export function publicQuestionsForIssuedIds(
  bank: readonly PlatformCorePublicQuestion[],
  issuedIds: readonly string[],
): PlatformCorePublicQuestion[] | null {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const issued = issuedIds.map((id) => byId.get(id) ?? null);
  if (issued.some((question) => question == null)) return null;
  return issued as PlatformCorePublicQuestion[];
}
