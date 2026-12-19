import assert from "node:assert/strict";
import test from "node:test";
import { parseAcademyDashboard } from "./parse";
import {
  filterLearnerCourses,
  mergeStudioLearnerCourses,
  sanitizeLearnerDashboard,
} from "./learner-catalog";
import { isAcademySeedCourseKey, isAcademyStudioSeedTitle } from "./legacy-seed";

test("confirmed seed courses and studio titles are hidden from learner catalog", () => {
  assert.equal(isAcademySeedCourseKey("welcome"), true);
  assert.equal(isAcademySeedCourseKey("support_getting_started"), true);
  assert.equal(isAcademySeedCourseKey("company_onboarding"), false);
  assert.equal(isAcademyStudioSeedTitle("Growth Partner Onboarding"), true);
  assert.equal(isAcademyStudioSeedTitle("Company onboarding"), false);

  const catalog = sanitizeLearnerDashboard(
    parseAcademyDashboard({
      has_customer: true,
      learning_paths: [
        { id: "p1", path_key: "getting_started", title: "Getting Started with Aipify" },
        { id: "p2", path_key: "company_ops", title: "Company operations" },
      ],
      courses: [
        { id: "c-seed", course_key: "welcome", title: "Welcome to Aipify" },
        { id: "c-real", course_key: "company_onboarding", title: "Company onboarding", path_title: "Company operations" },
      ],
      course_progress: [
        { id: "pr1", course_title: "Welcome to Aipify", status: "completed", progress_pct: 100 },
        { id: "pr2", course_id: "c-real", course_title: "Company onboarding", status: "in_progress", progress_pct: 40 },
      ],
      digital_badges: [{ id: "b1", title: "Aipify Foundations Complete" }],
      recommendations: [{ id: "r1", title: "Recommended: Hands-On Tutorial" }],
      academy_events: [{ id: "e1", title: "March Learning Campaign" }],
      community_resources: [{ id: "m1", title: "Community: Workflow Optimization Tips" }],
    }),
  );

  assert.deepEqual(
    catalog.courses.map((course) => course.id),
    ["c-real"],
  );
  assert.equal(catalog.courses[0]?.progress?.course_id, "c-real");
  assert.equal(catalog.digital_badges.length, 0);
  assert.equal(catalog.recommendations.length, 0);
  assert.equal(catalog.academy_events.length, 0);
  assert.equal(catalog.community_resources.length, 0);
});

test("progress prefers course id and catalog filter applies to every course", () => {
  const catalog = sanitizeLearnerDashboard(
    parseAcademyDashboard({
      has_customer: true,
      courses: [
        { id: "a", course_key: "alpha", title: "Shared title", path_title: "Ops" },
        { id: "b", course_key: "beta", title: "Shared title", path_title: "Sales" },
      ],
      course_progress: [
        { id: "p-a", course_id: "a", course_title: "Shared title", status: "in_progress", progress_pct: 20 },
        { id: "p-b", course_title: "Shared title", status: "completed", progress_pct: 100 },
      ],
    }),
  );
  assert.equal(catalog.courses.find((course) => course.id === "a")?.progress?.id, "p-a");
  assert.equal(catalog.courses.find((course) => course.id === "b")?.progress, undefined);

  const merged = mergeStudioLearnerCourses(catalog, [
    {
      id: "studio-1",
      course_key: "studio-1",
      title: "Published studio course",
      description: "General learning",
      format_type: "self_paced",
      content_type: "course",
      duration_minutes: 20,
      access_level: "customers",
      category_id: "cat-1",
      category_title: "Getting started",
      source: "studio",
    },
  ]);
  const filtered = filterLearnerCourses(merged.courses, "", "cat-1");
  assert.deepEqual(
    filtered.map((course) => course.id),
    ["studio-1"],
  );
});
