import assert from "node:assert/strict";
import test from "node:test";
import { parseAcademyStudioCenter } from "./parse";

const leakedAppPayload = {
  has_access: true,
  surface: "app",
  overview: {
    active_courses: 1,
    certified_users: 4,
    expiring_certifications: 2,
    completion_rate: 80,
    courses_requiring_review: 1,
    recommended_improvements: 3,
  },
  courses: [],
  analytics: {
    completion_rate: 80,
    pass_rate: 70,
    average_score: 88,
    module_drop_off_rate: 12.5,
    most_difficult_questions: [
      { prompt: "Platform question must not appear", difficulty_score: 90 },
    ],
    retraining_opportunities: 2,
  },
  recommendations: [{ key: "new_course", message_key: "new_course" }],
  audit: [{ id: "a1", event_type: "course_created", summary: "Platform course created", created_at: "2026-12-18T00:00:00Z" }],
};

test("company Studio surface scopes overview to company courses and drops leaked platform analytics", () => {
  const parsed = parseAcademyStudioCenter(leakedAppPayload);
  assert.equal(parsed.has_access, true);
  assert.equal(parsed.surface, "app");
  assert.equal(parsed.overview?.active_courses, 0);
  assert.equal(parsed.overview?.courses_requiring_review, 0);
  assert.equal(parsed.overview?.recommended_improvements, 0);
  assert.deepEqual(parsed.analytics?.most_difficult_questions, []);
  assert.deepEqual(parsed.recommendations, []);
  assert.deepEqual(parsed.audit, []);
});

test("company Studio surface counts only the issuer-scoped course list", () => {
  const parsed = parseAcademyStudioCenter({
    ...leakedAppPayload,
    courses: [
      {
        id: "c1",
        title: "Company course",
        status: "published",
        updated_at: "2026-01-01T00:00:00Z",
        questions: [{ id: "q1", prompt: "Company question", difficulty_score: 77, options: [] }],
      },
      {
        id: "c2",
        title: "Draft company course",
        status: "draft",
        updated_at: "2026-12-18T00:00:00Z",
        questions: [],
      },
    ],
  });
  assert.equal(parsed.overview?.active_courses, 1);
  assert.equal(parsed.overview?.courses_requiring_review, 1);
  assert.equal(parsed.overview?.recommended_improvements, 1);
  assert.deepEqual(parsed.analytics?.most_difficult_questions, [
    { prompt: "Company question", difficulty_score: 77 },
  ]);
});

test("platform Studio surface keeps Core overview and analytics", () => {
  const parsed = parseAcademyStudioCenter({
    ...leakedAppPayload,
    surface: "platform",
  });
  assert.equal(parsed.overview?.active_courses, 1);
  assert.equal(parsed.analytics?.most_difficult_questions[0]?.prompt, "Platform question must not appear");
  assert.equal(parsed.recommendations?.length, 1);
  assert.equal(parsed.audit?.length, 1);
});
