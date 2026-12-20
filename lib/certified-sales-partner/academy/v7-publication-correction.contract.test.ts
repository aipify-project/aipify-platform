import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function read(rel: string): string {
  return readFileSync(join(process.cwd(), rel), "utf8");
}

const sql = read("supabase/candidates/20261220200000_academy_studio_publication_objects_v7.sql");
const verify = read("supabase/candidates/20261220200000_academy_studio_publication_objects_v7_verify.sql");
const authz = read("supabase/candidates/20261220200000_academy_studio_publication_objects_v7_staging_authz_plan.sql");
const studio = read("components/academy-studio/AcademyStudioPanel.tsx");
const actions = read("app/api/academy-studio/actions/route.ts");
const overview = read("app/api/academy-studio/overview/route.ts");
const languages = read("app/api/academy-studio/languages/route.ts");
const notify = read("lib/certified-sales-partner/academy/publish-notification.ts");

assert.match(sql, /_ast284_require_studio_write/);
assert.match(sql, /_academy_studio_require_course_write/);
assert.match(sql, /v_issuer := coalesce\(v_course.csp_issuer_kind, 'platform'\)/);
assert.doesNotMatch(sql, /coalesce\(p_issuer_kind, 'platform'\)/);
assert.match(sql, /_academy_studio_learner_may_access/);
assert.match(sql, /_academy_studio_user_may_access/);
assert.match(sql, /_academy_studio_user_aipify_seller/);
assert.match(sql, /_academy_studio_user_company_seller/);
assert.match(sql, /_academy_studio_caller_seller_blocked/);
assert.match(sql, /_academy_studio_require_surface_write/);
assert.match(sql, /module_reorder_incomplete/);
assert.match(sql, /for update/);
assert.match(sql, /platform_language_definitions/);
assert.doesNotMatch(sql, /language in \('en', 'no', 'sv', 'da', 'pl', 'uk', 'es'\)/);
assert.doesNotMatch(sql, /return v_seller\s+or public\._academy_studio_caller_is_org_member/);
assert.doesNotMatch(sql, /create or replace function public\.get_academy_dashboard/);
assert.doesNotMatch(sql, /insert into public\.csp_academy_questions/);
assert.match(verify, /notify_derives_issuer_and_requires_publisher/);
assert.match(verify, /audience_requires_program_or_role/);
assert.match(verify, /learner_access_rechecked/);
assert.match(verify, /reorder_atomic/);
assert.match(sql, /recipient_scope/);
assert.match(sql, /eligible_learners/);
assert.match(sql, /_academy_studio_notification_visible/);
assert.match(sql, /_academy_studio_user_matches_any_org/);
assert.match(sql, /_academy_studio_caller_is_company_admin/);
assert.match(sql, /list_presence_notification_inbox/);
assert.doesNotMatch(
  sql,
  /join public.customers cu on cu.company_id = u.company_id/,
);
assert.match(verify, /list_presence_notification_inbox/);
assert.match(verify, /_ast284_caller_company_organization_id/);
assert.doesNotMatch(sql, /'applied', 'pending', 'certification_required'/);
assert.match(sql, /ou.status = 'active'/);
assert.doesNotMatch(
  sql,
  /join public.customers cu on cu.company_id = u.company_id/,
);
assert.match(verify, /seller_training_requires_approval/);
assert.match(verify, /membership_requires_active_organization_users/);
assert.match(verify, /notification_recipient_scope_and_listing/);
assert.match(verify, /studio_action_and_center_authorized/);
assert.match(sql, /record_academy_studio_action/);
assert.match(sql, /get_academy_studio_center/);
assert.match(sql, /assessment_required/);
assert.doesNotMatch(sql, /p_payload->>'score'/);
assert.match(sql, /_academy_studio_require_company_course_admin/);
assert.match(authz, /learner_cannot_notify/);
assert.match(authz, /company_admin_cannot_cross_tenant/);
assert.match(authz, /blocked_learner_cannot_continue/);
assert.match(authz, /publisher_can_notify/);
assert.match(authz, /eligible_learner_can_enroll/);
assert.match(authz, /jwt_subject_switches/);
assert.match(authz, /pending_seller_cannot_train/);
assert.match(authz, /inactive_membership_denied/);
assert.match(authz, /notify_deduplicates/);
assert.match(authz, /ineligible_notification_hidden/);
assert.match(authz, /pending_seller_cannot_start_or_complete/);
assert.match(authz, /pending_seller_cannot_open_partner_center/);
assert.match(authz, /company_admin_cannot_update_other_tenant_course/);
assert.match(authz, /blocked_aipify_keeps_merchant_seller_membership/);
assert.match(verify, /_academy_studio_user_seller_blocked/);
assert.doesNotMatch(
  sql.slice(
    sql.indexOf("create or replace function public._academy_studio_user_company_seller"),
    sql.indexOf("create or replace function public._academy_studio_audience_matches_user"),
  ),
  /_academy_studio_user_seller_blocked/,
);
assert.match(authz, /v_after = v_mid/);
assert.match(authz, /v7_authz_plan_refused_non_staging_or_question_drift/);
assert.match(authz, /auth.uid\(\) is not distinct from v_learner/);
assert.match(authz, /applied/);
assert.match(authz, /registered/);
assert.match(authz, /under_review/);
assert.match(authz, /needs_information/);
assert.match(authz, /invited/);
assert.match(authz, /suspended/);
assert.match(authz, /removed/);
assert.match(authz, /v_mapped_learner/);
assert.match(authz, /_ast284_current_user_id/);
assert.doesNotMatch(authz, /set status = 'certification_required'/);
assert.doesNotMatch(authz, /set status = 'inactive'/);
assert.doesNotMatch(authz, /Replace the three jwt subjects/);
assert.match(studio, /\/api\/academy-studio\/languages/);
assert.doesNotMatch(studio, /LANGUAGES\.map/);
assert.match(actions, /assertLocaleAllowedForFaq/);
assert.match(overview, /listAuthoritativeEnabledLocalesForFaq/);
assert.match(languages, /global_language_center/);
assert.match(notify, /Core derives issuer/);

console.log("v7-publication-correction.contract.test.ts: ok");
