/**
 * SERVER-ONLY: read the published course exam rules from Core.
 * Stored values win when present. Missing stored count keeps the current
 * issued-size overlay; this module does not auto-change live 15-of-25.
 */
import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export type LiveAcademyExamRules = {
  passScorePct: number | null;
  storedQuestionCount: number | null;
};

export async function loadLiveAcademyExamRules(courseKey: string): Promise<LiveAcademyExamRules> {
  try {
    const admin = createServiceRoleClient();
    const { data } = await admin
      .from("csp_academy_courses")
      .select("pass_score, exam_question_count, published")
      .eq("course_key", courseKey)
      .eq("published", true)
      .maybeSingle();
    return {
      passScorePct: typeof data?.pass_score === "number" ? data.pass_score : null,
      storedQuestionCount:
        typeof data?.exam_question_count === "number" ? data.exam_question_count : null,
    };
  } catch {
    return { passScorePct: null, storedQuestionCount: null };
  }
}

export function resolvePublishedPassScore(input: {
  livePassScore: number | null;
  fallbackPassScore: number;
}): number {
  if (typeof input.livePassScore === "number" && Number.isFinite(input.livePassScore)) {
    return input.livePassScore;
  }
  return input.fallbackPassScore;
}
