import { isAcademyStudioSeedTitle } from "@/lib/aipify/academy/legacy-seed";
import type {
  AcademyAnalytics,
  AcademyCourse,
  AcademyOverview,
  AcademyStudioCenter,
} from "./types";

const OUTDATED_MS = 180 * 24 * 60 * 60 * 1000;

export function visiblePlatformStudioCourses(courses: AcademyCourse[]): AcademyCourse[] {
  return courses.filter((course) => !isAcademyStudioSeedTitle(course.title));
}

function platformOverviewFromCourses(
  courses: AcademyCourse[],
  core: AcademyOverview | undefined,
  nowMs: number,
): AcademyOverview {
  return {
    active_courses: courses.filter((course) => course.status === "published").length,
    certified_users: core?.certified_users ?? 0,
    expiring_certifications: core?.expiring_certifications ?? 0,
    completion_rate: core?.completion_rate ?? 0,
    courses_requiring_review: courses.filter((course) => course.status === "draft").length,
    recommended_improvements: courses.filter((course) => {
      if (course.status !== "published") return false;
      const updated = Date.parse(course.updated_at);
      return Number.isFinite(updated) && updated < nowMs - OUTDATED_MS;
    }).length,
  };
}

function platformAnalyticsFromCourses(
  courses: AcademyCourse[],
  core: AcademyAnalytics | undefined,
): AcademyAnalytics {
  const questions = courses
    .flatMap((course) => course.questions)
    .filter((question) => question.prompt.trim().length > 0)
    .sort((a, b) => b.difficulty_score - a.difficulty_score)
    .slice(0, 3)
    .map((question) => ({
      prompt: question.prompt,
      difficulty_score: question.difficulty_score,
    }));

  return {
    completion_rate: core?.completion_rate ?? 0,
    pass_rate: core?.pass_rate ?? 0,
    average_score: core?.average_score ?? 0,
    // Live Core currently returns a fixed 12.5 drop-off. Treat that constant as unverified.
    module_drop_off_rate: core?.module_drop_off_rate === 12.5 ? 0 : (core?.module_drop_off_rate ?? 0),
    most_difficult_questions: questions,
    retraining_opportunities: core?.retraining_opportunities ?? 0,
  };
}

/**
 * Platform Studio counters follow the same visible issuer course list.
 * Hidden starter titles must not inflate active-course or review counts.
 */
export function isolatePlatformAcademyStudioCenter(
  center: AcademyStudioCenter,
  nowMs = Date.now(),
): AcademyStudioCenter {
  if (!center.has_access) return center;
  const courses = visiblePlatformStudioCourses(center.courses ?? []);
  return {
    ...center,
    courses,
    overview: platformOverviewFromCourses(courses, center.overview, nowMs),
    analytics: platformAnalyticsFromCourses(courses, center.analytics),
    default_passing_threshold:
      center.default_passing_threshold === 75 ? undefined : center.default_passing_threshold,
  };
}
