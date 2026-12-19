import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("learner enroll checks HTTP outcome and opens the course", () => {
  const src = read("components/app/academy/AcademyDashboardPanel.tsx");
  assert.match(src, /\/api\/aipify\/academy\/courses\/\$\{course\.id\}\/enroll/);
  assert.match(src, /!res\.ok \|\| body\?\.error \|\| !body\?\.status/);
  assert.match(src, /openCourse\(course\.id\)/);
  assert.match(src, /filterLearnerCourses/);
});

test("general learning publish skips product bind and seller sync unless seller audience", () => {
  const src = read("app/api/academy-studio/actions/route.ts");
  assert.match(src, /learning_kind === "general"/);
  assert.match(src, /!generalLearning/);
  assert.match(src, /requestedAudience === "growth_partners"/);
  assert.match(src, /notifyAcademyCoursePublished/);
  assert.match(src, /sellerSyncFailed/);
});

test("enroll and complete try studio RPCs before phase 94 courses", () => {
  const enroll = read("app/api/aipify/academy/courses/[courseId]/enroll/route.ts");
  const complete = read("app/api/aipify/academy/courses/[courseId]/complete/route.ts");
  assert.match(enroll, /enroll_academy_studio_course/);
  assert.match(enroll, /enroll_academy_course/);
  assert.match(complete, /complete_academy_studio_course/);
  assert.match(complete, /complete_academy_course/);
});
