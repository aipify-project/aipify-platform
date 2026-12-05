-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe — DO NOT APPLY without exact YES_E.
-- Synthetic Starter 1/1/1 customer for Core provisioning verification.
-- No Production. No real payment. No email send.

-- Preconditions:
--   * Staging project auedugihkduoaikfusqe
--   * public.plans.starter = 1/1/1 verified
--   * YES_G helper preferred but seed can use direct starter plan_id

-- Synthetic IDs (reserved; never collide with Production)
-- company:  a1111111-e111-4111-8111-111111111101
-- customer: a1111111-e111-4111-8111-111111111102

begin;

-- Pre counts (record in RESULT before apply)
-- select count(*) from companies where id = 'a1111111-e111-4111-8111-111111111101';
-- select count(*) from customers where id = 'a1111111-e111-4111-8111-111111111102';
-- select count(*) from subscriptions where customer_id = 'a1111111-e111-4111-8111-111111111102';

insert into public.companies (id, name, slug, is_platform)
values (
  'a1111111-e111-4111-8111-111111111101',
  'SYNTHETIC_STARTER_111',
  'synthetic-starter-111-v2',
  false
)
on conflict (id) do nothing;

-- customers / organizations linkage must follow Staging schema conventions;
-- expand with exact Staging required columns on YES_E apply pack.
-- Placeholder: operator completes insert using Staging-validated customer create RPC
-- prefer: set_platform_portal_customer_commercial_plan with starter plan_id + mode=recurring

-- Expected post-assert:
--   subscriptions.plan_key = 'starter'
--   max_users=1, max_installations=1, max_domains=1
--   billing_cycle in ('monthly','yearly') — not lifetime unless duration test

commit;

-- Cleanup candidate: docs/platform/sql-candidates/staging_yes_e_synthetic_starter_111_cleanup_v1.sql
