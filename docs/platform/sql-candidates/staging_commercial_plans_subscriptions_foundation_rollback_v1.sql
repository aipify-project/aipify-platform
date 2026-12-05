-- ROLLBACK / RECOVERY — Staging auedugihkduoaikfusqe ONLY.
-- Companion to 20261205040000_staging_commercial_plans_subscriptions_foundation_v1.sql
-- Nondestructive default: remove baseline RPCs only.
-- Tables are dropped only when empty (preserve any rows). No Production. No blind drops.

-- 1) Remove baseline commercial RPCs installed by the dependency pack.
drop function if exists public.set_platform_portal_customer_commercial_plan(
  uuid, uuid, text, text, integer, text, text
);
drop function if exists public.get_platform_portal_commercial_plans();

-- 2) Optional empty-table cleanup (skipped if any catalog or subscription rows exist)
do $$
begin
  if to_regclass('public.subscriptions') is not null
     and not exists (select 1 from public.subscriptions limit 1) then
    drop table public.subscriptions;
  end if;

  if to_regclass('public.plans') is not null
     and not exists (select 1 from public.plans limit 1) then
    drop table public.plans;
  end if;
end $$;

-- Recovery note: re-apply the foundation candidate, then sealed YES_G/E in order.
-- Existing customers / companies / organizations / audit tables are untouched.
