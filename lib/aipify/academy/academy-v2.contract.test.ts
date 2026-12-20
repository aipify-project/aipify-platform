import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("learner enroll checks HTTP outcome and opens the course", () => {
  const dashboard = read("components/app/academy/AcademyDashboardPanel.tsx");
  const player = read("components/app/academy/AcademyCoursePlayerPanel.tsx");
  assert.match(dashboard, /openCourse\(course\.id\)/);
  assert.match(dashboard, /filterLearnerCourses/);
  assert.match(player, /\/api\/aipify\/academy\/courses\/\$\{found\.id\}\/enroll/);
  assert.match(player, /!enrollRes\.ok \|\| body\?\.error \|\| !body\?\.status/);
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
  assert.match(enroll, /course_unavailable/);
  assert.match(enroll, /isMissingAcademyRpcError/);
  assert.match(complete, /complete_academy_studio_course/);
  assert.match(complete, /complete_academy_course/);
  assert.match(complete, /course_unavailable/);
  assert.match(complete, /isMissingAcademyRpcError/);
});

test("learner catalog does not fail closed solely because legacy dashboard is absent", () => {
  const src = read("app/api/aipify/academy/learner-catalog/route.ts");
  assert.match(src, /isMissingAcademyRpcError/);
  assert.match(src, /emptyLearnerCatalog/);
  assert.match(src, /list_academy_learner_studio_courses/);
  assert.match(src, /legacyMissing && studioMissing/);
  assert.doesNotMatch(src, /if \(error\) return NextResponse\.json\(\{ error: error\.message \}, \{ status: 400 \}\);\s+let catalog = sanitizeLearnerDashboard/);
});

test("pending and ordinary Academy surfaces hide premature seller Academy CTAs", () => {
  const growth = read("components/app/growth/AppGrowthRecommendations.tsx");
  const growthApi = read("app/api/app/growth-recommendations/route.ts");
  const dashboard = read("components/app/academy/AcademyDashboardPanel.tsx");
  const academyPage = read("app/app/academy/page.tsx");
  const statusPanel = read("components/app/sales-partner-commercial/SellerApplicationStatusPanel.tsx");
  assert.match(growth, /academy_open === true/);
  assert.match(growth, /const academyVisible = academyOpen && sellerState !== "blocked"/);
  assert.match(growthApi, /academy_open: academyOpen/);
  assert.match(growthApi, /sellerAcademyCtaOpen/);
  assert.match(dashboard, /showSellerAcademy \?/);
  assert.match(academyPage, /showSellerAcademy=\{learner.allowed && !learner.membershipOnly\}/);
  assert.match(statusPanel, /approved \?/);
  assert.match(read("app/app/sales-partner/academy/page.tsx"), /redirect\("\/app\/sales-partner"\)/);
  assert.match(read("app/app/sales-partner/layout.tsx"), /publicSellerAwaitingProgramDecision/);
});

test("learner catalog keeps personal accounts without tenant context on an empty Academy state", () => {
  const src = read("app/api/aipify/academy/learner-catalog/route.ts");
  assert.match(src, /isNoTenantAcademyError/);
  assert.match(src, /legacyMissing \|\| noTenant/);
  assert.match(src, /!studioMissing && !studioNoTenant/);
});

test("briefing and recommendation routes distinguish missing legacy RPC from other errors", () => {
  const briefing = read("app/api/aipify/academy/briefings/generate/route.ts");
  const dismiss = read("app/api/aipify/academy/recommendations/[recommendationId]/dismiss/route.ts");
  const categories = read("app/api/academy-studio/categories/route.ts");
  assert.match(briefing, /isMissingAcademyRpcError/);
  assert.match(briefing, /503/);
  assert.match(dismiss, /isMissingAcademyRpcError/);
  assert.match(categories, /isMissingAcademyRpcError/);
  assert.match(categories, /status: 400/);
});
