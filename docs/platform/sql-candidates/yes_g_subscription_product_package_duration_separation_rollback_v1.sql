-- ROLLBACK / RECOVERY for YES_G — DO NOT RUN without exact owner rollback YES.
-- Staging auedugihkduoaikfusqe first. Does not delete customer commercial data.
-- Restores prior 7-arg set_platform_portal_customer_commercial_plan from
-- supabase/migrations/20261934100000_platform_portal_customer_commercial_plan.sql

-- 1) Drop 8-arg function introduced by YES_G
drop function if exists public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text, text
);

-- 2) Drop helper
drop function if exists public._resolve_product_package_capacity(text);

-- 3) Drop package column (null legacy rows only; no datarepair)
alter table public.subscriptions
  drop constraint if exists subscriptions_product_package_key_check;

alter table public.subscriptions
  drop column if exists product_package_key;

-- 4) Re-apply CREATE for 7-arg set_platform_portal_customer_commercial_plan
--    by executing the function body from migration 20261934100000 verbatim
--    (operator: paste/apply that file's set_platform_portal_customer_commercial_plan
--     section only — do not re-run get_platform_portal_commercial_plans unless needed).

-- Post-check:
--   select pg_get_function_identity_arguments(p.oid)
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and p.proname = 'set_platform_portal_customer_commercial_plan';
-- Expect: uuid, uuid, text, text, integer, text, text
