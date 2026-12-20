import {
  isAcademySeedBadgeTitle,
  isAcademySeedCommunityTitle,
  isAcademySeedCourseKey,
  isAcademySeedEventTitle,
  isAcademySeedPathKey,
  isAcademySeedRecommendationTitle,
} from "./legacy-seed";
import type {
  AcademyCourse,
  AcademyDashboard,
  CourseProgress,
  LearningPath,
} from "./types";

export type LearnerCourse = AcademyCourse & {
  progress?: CourseProgress;
  category_id?: string | null;
  category_title?: string | null;
  issuer_kind?: "platform" | "company" | "tenant";
  issuer_name?: string | null;
  certification_required?: boolean;
  source?: "phase94" | "studio";
  modules?: Array<{
    id: string;
    title: string;
    module_order: number;
    module_type?: string;
    content?: Record<string, unknown>;
    estimated_minutes?: number;
  }>;
};

export type LearnerCatalog = {
  has_customer: boolean;
  academy_enabled: boolean;
  courses: LearnerCourse[];
  learning_paths: LearningPath[];
  course_progress: CourseProgress[];
  digital_badges: AcademyDashboard["digital_badges"];
  recommendations: AcademyDashboard["recommendations"];
  academy_events: AcademyDashboard["academy_events"];
  community_resources: AcademyDashboard["community_resources"];
  briefings: AcademyDashboard["briefings"];
  studio_distribution_available: boolean;
};

function progressForCourse(
  course: AcademyCourse,
  progress: CourseProgress[],
  courses: AcademyCourse[],
): CourseProgress | undefined {
  const byId = progress.find((row) => row.course_id && row.course_id === course.id);
  if (byId) return byId;
  const titleMatches = courses.filter((item) => item.title === course.title);
  if (titleMatches.length !== 1) return undefined;
  return progress.find((row) => !row.course_id && row.course_title === course.title);
}

export function emptyLearnerCatalog(): LearnerCatalog {
  return sanitizeLearnerDashboard({
    has_customer: true,
    human_oversight_required: true,
    academy_enabled: true,
    microlearning_enabled: true,
    role_based_recommendations: true,
    certification_prep_enabled: true,
    readiness_score: 0,
    participation_pct: 0,
    completion_rate_pct: 0,
    courses_completed: 0,
    courses_in_progress: 0,
    certification_progress_pct: 0,
    learning_pillars: [],
    access_levels: [],
    learning_formats: [],
    learning_paths: [],
    courses: [],
    course_progress: [],
    digital_badges: [],
    recommendations: [],
    organizational_reports: [],
    academy_events: [],
    community_resources: [],
    role_based_learning: [],
    continuous_learning: [],
    briefings: [],
  });
}

export function sanitizeLearnerDashboard(dashboard: AcademyDashboard): LearnerCatalog {
  const genuinePaths = dashboard.learning_paths.filter((path) => !isAcademySeedPathKey(path.path_key));
  const genuineCourses = dashboard.courses.filter((course) => !isAcademySeedCourseKey(course.course_key));
  const genuineIds = new Set(genuineCourses.map((course) => course.id));
  const genuineTitles = new Set(genuineCourses.map((course) => course.title));

  const progress = dashboard.course_progress.filter((row) => {
    if (row.course_id) return genuineIds.has(row.course_id);
    return genuineTitles.has(row.course_title);
  });

  const courses: LearnerCourse[] = genuineCourses.map((course) => ({
    ...course,
    progress: progressForCourse(course, progress, genuineCourses),
    category_id: genuinePaths.find((path) => path.title === course.path_title)?.id ?? null,
    category_title: course.path_title ?? null,
    issuer_kind: "tenant",
    source: "phase94",
  }));

  return {
    has_customer: dashboard.has_customer,
    academy_enabled: dashboard.academy_enabled !== false,
    courses,
    learning_paths: genuinePaths,
    course_progress: progress,
    digital_badges: dashboard.digital_badges.filter((badge) => !isAcademySeedBadgeTitle(badge.title)),
    recommendations: dashboard.recommendations.filter(
      (item) => !isAcademySeedRecommendationTitle(item.title),
    ),
    academy_events: dashboard.academy_events.filter((event) => !isAcademySeedEventTitle(event.title)),
    community_resources: dashboard.community_resources.filter(
      (item) => !isAcademySeedCommunityTitle(item.title),
    ),
    briefings: dashboard.briefings,
    studio_distribution_available: false,
  };
}

export function mergeStudioLearnerCourses(
  catalog: LearnerCatalog,
  studioCourses: LearnerCourse[],
): LearnerCatalog {
  const existing = new Set(catalog.courses.map((course) => course.id));
  const extra = studioCourses.filter((course) => !existing.has(course.id));
  return {
    ...catalog,
    courses: [...catalog.courses, ...extra],
    studio_distribution_available: true,
  };
}

export function filterLearnerCourses(
  courses: LearnerCourse[],
  query: string,
  categoryId: string,
): LearnerCourse[] {
  const needle = query.trim().toLowerCase();
  return courses.filter((course) => {
    if (categoryId !== "all" && course.category_id !== categoryId && course.path_title !== categoryId) {
      return false;
    }
    if (!needle) return true;
    return (
      course.title.toLowerCase().includes(needle) ||
      course.description.toLowerCase().includes(needle) ||
      (course.path_title ?? "").toLowerCase().includes(needle)
    );
  });
}
