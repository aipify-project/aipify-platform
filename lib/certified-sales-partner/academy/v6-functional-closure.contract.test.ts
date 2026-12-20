import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

const studio = read("components/academy-studio/AcademyStudioPanel.tsx");
const actions = read("app/api/academy-studio/actions/route.ts");
const categories = read("app/api/academy-studio/categories/route.ts");
const player = read("components/app/academy/AcademyCoursePlayerPanel.tsx");
const dashboard = read("components/app/academy/AcademyDashboardPanel.tsx");
const sellerMaterialsPage = read("app/app/sales-partner/materials/page.tsx");
const appMaterialsApi = read("app/api/app/sales-partner/materials/route.ts");
const cspMaterialsApi = read("app/api/certified-sales-partner/materials/route.ts");
const sql = read("supabase/candidates/20261220120000_academy_studio_publication_objects_v6.sql");

assert.match(studio, /searchCourses/);
assert.match(studio, /unpublish_course/);
assert.match(studio, /archive_course/);
assert.match(studio, /previewCourse/);
assert.match(studio, /archiveCategory/);
assert.match(actions, /unpublish_academy_studio_course/);
assert.match(actions, /sellerSyncFailed/);
assert.match(actions, /\/app\/sales-partner\/academy/);
assert.match(categories, /archive_academy_studio_category/);
assert.match(categories, /update_academy_studio_category/);
assert.match(studio, /moveCategoryUp/);
assert.match(studio, /sort_order/);
assert.match(actions, /assignStudioCourseCategory/);
assert.match(actions, /categories_unavailable/);
assert.match(player, /completeAndContinue/);
assert.match(player, /previousLesson/);
assert.match(player, /dispatchOpenKompis/);
assert.match(player, /\/enroll/);
assert.match(dashboard, /openCourse\(course\.id\)/);
assert.match(sellerMaterialsPage, /SellerMarketingMaterialsCenter/);
assert.match(sellerMaterialsPage, /SalesPartnerMaterialsLibraryPanel/);
assert.match(appMaterialsApi, /list_sales_partner_merchant_materials/);
assert.match(appMaterialsApi, /isCspPublicSellingStatus/);
assert.match(appMaterialsApi, /notice: "tenant_materials_core"/);
assert.match(appMaterialsApi, /materials_writes_not_activated/);
assert.match(cspMaterialsApi, /isCspPublicSellingStatus/);
assert.match(sql, /unpublish_academy_studio_course/);
assert.match(sql, /list_academy_learner_studio_courses/);
assert.doesNotMatch(sql, /create or replace function public\.get_academy_dashboard/);
assert.doesNotMatch(sql, /create or replace function public\.csp_record_academy_attempt/);
assert.doesNotMatch(sql, /insert into public\.csp_academy_questions/);

console.log("v6-functional-closure.contract.test.ts: ok");
