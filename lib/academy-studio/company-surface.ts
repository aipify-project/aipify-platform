import type {
  AcademyAnalytics,
  AcademyCourse,
  AcademyOverview,
  AcademyStudioCenter,
} from "./types";

const OUTDATED_MS = 180 * 24 * 60 * 60 * 1000;

function companyOverviewFromCourses(courses: AcademyCourse[], nowMs: number): AcademyOverview {
  return {
    active_courses: courses.filter((course) => course.status === "published").length,
    certified_users: 0,
    expiring_certifications: 0,
    completion_rate: 0,
    courses_requiring_review: courses.filter((course) => course.status === "draft").length,
    recommended_improvements: courses.filter((course) => {
      if (course.status !== "published") return false;
      const updated = Date.parse(course.updated_at);
      return Number.isFinite(updated) && updated < nowMs - OUTDATED_MS;
    }).length,
  };
}

function companyAnalyticsFromCourses(courses: AcademyCourse[]): AcademyAnalytics {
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
    completion_rate: 0,
    pass_rate: 0,
    average_score: 0,
    module_drop_off_rate: 0,
    most_difficult_questions: questions,
    retraining_opportunities: 0,
  };
}

/**
 * Company Academy Studio must not display global Studio KPIs, questions,
 * recommendations, or audit rows. Course list from Core is already issuer-scoped.
 */
export function isolateCompanyAcademyStudioCenter(
  center: AcademyStudioCenter,
  nowMs = Date.now(),
): AcademyStudioCenter {
  if (!center.has_access) return center;
  const courses = center.courses ?? [];
  return {
    ...center,
    surface: "app",
    overview: companyOverviewFromCourses(courses, nowMs),
    analytics: companyAnalyticsFromCourses(courses),
    recommendations: [],
    audit: [],
  };
}
