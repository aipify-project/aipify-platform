/**
 * Confirmed Phase 94 / Phase 284 starter records.
 * Hide from customer surfaces. Do not delete genuine customer progress.
 */

export const ACADEMY_SEED_PATH_KEYS = new Set([
  "getting_started",
  "support_ai_basics",
  "knowledge_centers",
  "governance_fundamentals",
  "aipify_administrator",
  "governance_specialist",
  "support_operations",
  "partner_implementation",
  "partner_commercial",
  "executive_ai_strategy",
  "executive_governance",
]);

export const ACADEMY_SEED_COURSE_KEYS = new Set([
  "welcome",
  "core_concepts",
  "hands_on",
  "daily_tip_actions",
  "daily_tip_briefing",
  "refresher_governance",
]);

export const ACADEMY_SEED_EVENT_TITLES = new Set([
  "Academy Live: Governance Best Practices",
  "March Learning Campaign",
  "Feature Update: Strategic Intelligence",
]);

export const ACADEMY_SEED_BADGE_TITLES = new Set([
  "Aipify Foundations Complete",
  "First Course Milestone",
  "Support AI Basics",
]);

export const ACADEMY_SEED_RECOMMENDATION_TITLES = new Set([
  "Recommended: Hands-On Tutorial",
  "Complete Governance Fundamentals",
  "Partner Implementation Methodology",
]);

export const ACADEMY_SEED_COMMUNITY_TITLES = new Set([
  "Community: Workflow Optimization Tips",
  "Expert Webinar: Enterprise Deployment",
  "Best Practice: Knowledge Center Structure",
]);

export const ACADEMY_STUDIO_SEED_TITLES = new Set([
  "Growth Partner Onboarding",
  "Shopify Installation Training",
]);

export function isAcademySeedPathKey(pathKey?: string | null): boolean {
  return Boolean(pathKey && ACADEMY_SEED_PATH_KEYS.has(pathKey));
}

export function isAcademySeedCourseKey(courseKey?: string | null): boolean {
  if (!courseKey) return false;
  if (ACADEMY_SEED_COURSE_KEYS.has(courseKey)) return true;
  return courseKey.startsWith("support_");
}

export function isAcademySeedEventTitle(title?: string | null): boolean {
  return Boolean(title && ACADEMY_SEED_EVENT_TITLES.has(title));
}

export function isAcademySeedBadgeTitle(title?: string | null): boolean {
  return Boolean(title && ACADEMY_SEED_BADGE_TITLES.has(title));
}

export function isAcademySeedRecommendationTitle(title?: string | null): boolean {
  return Boolean(title && ACADEMY_SEED_RECOMMENDATION_TITLES.has(title));
}

export function isAcademySeedCommunityTitle(title?: string | null): boolean {
  return Boolean(title && ACADEMY_SEED_COMMUNITY_TITLES.has(title));
}

export function isAcademyStudioSeedTitle(title?: string | null): boolean {
  return Boolean(title && ACADEMY_STUDIO_SEED_TITLES.has(title));
}
