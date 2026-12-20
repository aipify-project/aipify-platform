import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isSellerContinuationPath,
  parseDirectFreeCustomerResult,
} from "./direct-free-customer";

const sql = readFileSync(
  "supabase/migrations/candidates/20261219140000_direct_free_kompis_web_customer_v1.sql",
  "utf8",
);
const verify = readFileSync(
  "supabase/migrations/candidates/20261219140000_direct_free_kompis_web_customer_v1.verify.sql",
  "utf8",
);
const recovery = readFileSync(
  "supabase/migrations/candidates/20261219140000_direct_free_kompis_web_customer_v1.recovery.sql",
  "utf8",
);
const callback = readFileSync("app/auth/callback/route.ts", "utf8");
const layout = readFileSync("app/app/layout.tsx", "utf8");
const registerForm = readFileSync("components/auth/FreeAccountRegisterForm.tsx", "utf8");
const startPage = readFileSync(
  "components/marketing/kompis-web-sales/KompisWebStartPage.tsx",
  "utf8",
);
const salesPage = readFileSync(
  "components/marketing/kompis-web-sales/KompisWebSalesPage.tsx",
  "utf8",
);
const sellerForm = readFileSync(
  "components/marketing/growth-partners/GrowthPartnerApplicationForm.tsx",
  "utf8",
);

assert.match(sql, /ensure_direct_free_aipify_customer/);
assert.match(sql, /website_kompis_plan/);
assert.match(sql, /add column if not exists mode text default 'safe'/);
assert.match(sql, /add column if not exists settings jsonb default '\{\}'::jsonb/);
assert.match(sql, /add column if not exists enabled_at timestamptz/);
assert.match(sql, /update public\.companies\s+set name = v_display_name\s+where id = v_company_id/);
assert.doesNotMatch(sql, /update public\.companies\s+set name = v_display_name,\s+updated_at/);
assert.match(sql, /Do not invent/);
assert.match(sql, /answer_quota', 150/);
assert.match(sql, /preserved_paid/);
assert.match(sql, /unconnected/);
assert.match(sql, /Do not invent "My Company"/);
assert.doesNotMatch(sql, /values \(v_display_name, v_slug, false\)[\s\S]*My Company/);
assert.doesNotMatch(sql, /000000000/);
assert.doesNotMatch(sql, /insert into public.customer_domains/i);
assert.doesNotMatch(sql, /insert into public.installations/i);
assert.doesNotMatch(sql, /insert into public.subscriptions/i);
assert.match(verify, /ensure_direct_free_aipify_customer/);
assert.match(recovery, /drop function if exists public.ensure_direct_free_aipify_customer/);

const sqlV2 = readFileSync(
  "supabase/migrations/candidates/20261219150000_direct_free_kompis_web_customer_v2.sql",
  "utf8",
);
const verifyV2 = readFileSync(
  "supabase/migrations/candidates/20261219150000_direct_free_kompis_web_customer_v2.verify.sql",
  "utf8",
);
assert.match(sqlV2, /customer_not_active/);
assert.match(sqlV2, /preserved_suspended/);
assert.match(sqlV2, /\? 'answer_quota'/);
assert.doesNotMatch(verifyV2, /::regprocedure/);
assert.match(verifyV2, /from pg_proc p/);

const sqlV3 = readFileSync(
  "supabase/migrations/candidates/20261220100000_direct_free_kompis_web_customer_v3.sql",
  "utf8",
);
const verifyV3 = readFileSync(
  "supabase/migrations/candidates/20261220100000_direct_free_kompis_web_customer_v3.verify.sql",
  "utf8",
);
const recoveryV3 = readFileSync(
  "supabase/migrations/candidates/20261220100000_direct_free_kompis_web_customer_v3.recovery.sql",
  "utf8",
);
assert.match(sqlV3, /_core_customer_relation_denied/);
assert.match(sqlV3, /_irp_user_account_ok/);
assert.match(sqlV3, /preserved_existing/);
assert.match(sqlV3, /archived/);
assert.match(sqlV3, /on conflict \(tenant_id, module_key\) do nothing/);
assert.doesNotMatch(sqlV3, /on conflict \(tenant_id, module_key\) do update/);
assert.match(verifyV3, /preserves_existing_license/);
assert.match(recoveryV3, /preserved_suspended/);
assert.match(recoveryV3, /on conflict \(tenant_id, module_key\) do update/);

const sqlV4 = readFileSync(
  "supabase/migrations/candidates/20261220120000_direct_free_kompis_web_customer_v4.sql",
  "utf8",
);
const verifyV4 = readFileSync(
  "supabase/migrations/candidates/20261220120000_direct_free_kompis_web_customer_v4.verify.sql",
  "utf8",
);
const recoveryV4 = readFileSync(
  "supabase/migrations/candidates/20261220120000_direct_free_kompis_web_customer_v4.recovery.sql",
  "utf8",
);
assert.match(sqlV4, /_direct_free_uninitialized_module_eligible/);
assert.match(sqlV4, /_direct_free_commercial_entitlement_present/);
assert.match(sqlV4, /NULL plan alone is not eligibility/);
assert.match(sqlV4, /initialized_uninitialized/);
assert.match(sqlV4, /_irp_user_account_ok/);
assert.match(sqlV4, /_core_customer_relation_denied/);
assert.match(sqlV4, /answer_quota', 150/);
assert.match(sqlV4, /on conflict \(tenant_id, module_key\) do nothing/);
assert.doesNotMatch(sqlV4, /on conflict \(tenant_id, module_key\) do update/);
assert.match(verifyV4, /null_plan_alone_not_eligibility/);
assert.match(verifyV4, /initializes_eligible_uninitialized/);
assert.doesNotMatch(verifyV4, /::regprocedure/);
assert.match(recoveryV4, /Existing licensed accounts keep entitlement/);
assert.match(recoveryV4, /drop function if exists public._direct_free_uninitialized_module_eligible/);
assert.doesNotMatch(recoveryV4, /initialized_uninitialized/);

const sqlV41 = readFileSync(
  "supabase/migrations/candidates/20261220123000_direct_free_kompis_web_customer_v4_1.sql",
  "utf8",
);
assert.match(sqlV41, /execute \$q\$/);
assert.match(sqlV41, /to_regclass\('public.invoices'\) is not null then/);
assert.doesNotMatch(
  sqlV41,
  /to_regclass\('public.invoices'\) is not null\s+and exists/,
);
assert.match(sqlV41, /NULL plan alone is not eligibility/);
assert.match(sqlV41, /initialized_uninitialized/);
assert.match(sqlV41, /insert into public.website_kompis_plan_events/);
assert.match(
  sqlV41,
  /to_regclass\('public.website_kompis_plan_events'\) is not null then\s+execute \$q\$/,
);

const employeeV3 = readFileSync(
  "supabase/migrations/candidates/20261220103000_employee_invitation_setup_accept_v3.sql",
  "utf8",
);
assert.match(employeeV3, /_irp_user_account_ok/);
assert.match(employeeV3, /account_not_authorized/);
assert.match(employeeV3, /organization_employee_invitations_org_idx/);
assert.match(employeeV3, /grant select, insert, update, delete on table public.organization_employee_invitations to service_role/);
assert.match(employeeV3, /organization_employee_profiles_team_id_fkey/);
assert.doesNotMatch(employeeV3, /create table if not exists public.employee_/);

const growthV3 = readFileSync(
  "supabase/migrations/candidates/20261220102000_list_published_app_growth_recommendations_v3.sql",
  "utf8",
);
assert.match(growthV3, /_core_customer_relation_denied/);
assert.match(growthV3, /_irp_user_account_ok/);
assert.match(growthV3, /archived/);
assert.match(callback, /ensureDirectFreeAipifyCustomer/);
assert.match(layout, /ensureDirectFreeAipifyCustomer/);
assert.match(registerForm, /product_intent: "kompis_web"/);
assert.match(startPage, /product_intent: "kompis_web"/);
assert.match(startPage, /companyRequired=\{false\}/);
assert.match(startPage, /companyLabel: `\$\{checkoutLabels.companyLabel\} \(\$\{labels.signupCard.websiteOptional\}\)`/);
assert.match(
  salesPage,
  /labels\.signupCard\.companyLabel[\s\S]*labels\.signupCard\.websiteOptional/,
);
assert.match(sellerForm, /product_intent: "growth_partner"/);

assert.equal(isSellerContinuationPath("/app/growth-partner"), true);
assert.equal(isSellerContinuationPath("/app"), false);

const parsed = parseDirectFreeCustomerResult({
  ok: true,
  found: true,
  customer_id: "cust",
  plan: "free",
  plan_state: "active",
  domain_count: 0,
});
assert.equal(parsed.plan, "free");
assert.equal(parsed.domainCount, 0);

console.log("ok direct free customer contract");
