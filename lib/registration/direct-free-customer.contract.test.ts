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
