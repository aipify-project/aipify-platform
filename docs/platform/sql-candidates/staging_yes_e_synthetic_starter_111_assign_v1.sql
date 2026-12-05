-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe — DO NOT APPLY without exact YES_E.
-- Assigns Starter package capacity 1/1 (users/installations) to synthetic customer.
-- Uses YES_G _resolve_product_package_capacity (same ceilings as assign RPC).
-- Does not call set_platform_portal_customer_commercial_plan (requires platform JWT).
-- Platform RPC path remains for authenticated operator QA after seed.
-- No Production. No SP mutation. No email/payment.

-- Synthetic customer: a1111111-e111-4111-8111-111111111102

begin;

-- Guard: only synthetic staging row
if not exists (
  select 1
  from public.customers cu
  where cu.id = 'a1111111-e111-4111-8111-111111111102'::uuid
    and cu.environment_type = 'staging'
    and cu.organization_number = 'INT-STAGING-YES-E-STARTER111'
) then
  raise exception 'YES_E_SYNTHETIC_CUSTOMER_MISSING';
end if;

-- Remove prior synthetic subscription only (idempotent re-run)
delete from public.subscriptions
where customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid;

with
pkg as (
  select * from public._resolve_product_package_capacity('starter')
),
starter_plan as (
  select p.*
  from public.plans p
  where p.plan_key = 'starter'
    and p.is_active = true
    and lower(p.billing_cycle) in ('monthly', 'yearly')
  order by case lower(p.billing_cycle) when 'monthly' then 1 else 2 end
  limit 1
)
insert into public.subscriptions (
  customer_id,
  plan_name,
  plan_type,
  status,
  billing_cycle,
  price_amount,
  currency,
  max_users,
  max_installations,
  max_domains,
  plan_id,
  plan_key,
  product_package_key,
  current_period_start,
  current_period_end,
  provider,
  license_service_status
)
select
  'a1111111-e111-4111-8111-111111111102'::uuid,
  sp.name,
  sp.plan_key,
  'active',
  sp.billing_cycle,
  coalesce(sp.price_amount, 0),
  coalesce(nullif(btrim(sp.currency), ''), 'NOK'),
  pkg.max_users,
  pkg.max_installations,
  pkg.max_domains,
  sp.id,
  sp.plan_key,
  pkg.package_key,
  now(),
  now() + interval '1 month',
  'manual',
  'active'
from pkg
cross join starter_plan sp;

-- Assert package ceilings (Kompis standard: 1 user, 1 installation)
if not exists (
  select 1
  from public.subscriptions s
  where s.customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid
    and s.product_package_key = 'starter'
    and s.max_users = 1
    and s.max_installations = 1
    and s.status = 'active'
) then
  raise exception 'YES_E_STARTER_CAPACITY_ASSERT_FAILED';
end if;

-- Duration ≠ package: set lifetime duration while keeping starter capacity
with life as (
  select p.*
  from public.plans p
  where lower(p.plan_key) = 'lifetime'
    and lower(p.billing_cycle) = 'lifetime'
    and p.is_active = true
  limit 1
)
update public.subscriptions s
set
  plan_id = life.id,
  plan_key = life.plan_key,
  plan_name = life.name,
  plan_type = life.plan_key,
  billing_cycle = life.billing_cycle,
  current_period_end = null,
  -- capacity unchanged
  product_package_key = 'starter',
  max_users = 1,
  max_installations = 1,
  updated_at = now()
from life
where s.customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid;

if not exists (
  select 1
  from public.subscriptions s
  where s.customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid
    and lower(s.billing_cycle) = 'lifetime'
    and s.product_package_key = 'starter'
    and s.max_users = 1
    and s.max_installations = 1
) then
  raise exception 'YES_E_LIFETIME_DURATION_PACKAGE_SEPARATION_FAILED';
end if;

commit;

-- Next: staging_yes_e_synthetic_starter_111_verify_v1.sql
-- Cleanup: staging_yes_e_synthetic_starter_111_cleanup_v1.sql
