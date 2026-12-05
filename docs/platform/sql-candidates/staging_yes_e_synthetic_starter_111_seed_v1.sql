-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe — DO NOT APPLY without exact YES_E.
-- Synthetic identity for Starter 1 user / 1 installation package verification.
-- Preconditions: YES_G applied on Staging; public.plans.starter has max_users=1, max_installations=1.
-- No Production. No real payment. No email. No auth user creation.

-- Synthetic IDs (fixed; never use in Production)
-- company:  a1111111-e111-4111-8111-111111111101
-- customer: a1111111-e111-4111-8111-111111111102  (= organization id)

begin;

-- Pre counts (must be 0 before first seed)
-- select count(*) from public.companies where id = 'a1111111-e111-4111-8111-111111111101';
-- select count(*) from public.customers where id = 'a1111111-e111-4111-8111-111111111102';
-- select count(*) from public.subscriptions where customer_id = 'a1111111-e111-4111-8111-111111111102';

insert into public.companies (id, name, slug, is_platform)
values (
  'a1111111-e111-4111-8111-111111111101',
  'SYNTHETIC_STARTER_111',
  'synthetic-starter-111-v2',
  false
)
on conflict (id) do update
set
  name = excluded.name,
  slug = excluded.slug,
  is_platform = false;

insert into public.customers (
  id,
  customer_number,
  company_id,
  customer_type,
  company_name,
  organization_number,
  email,
  country,
  language,
  status,
  environment_type,
  slug,
  timezone
) values (
  'a1111111-e111-4111-8111-111111111102',
  public.format_customer_number(nextval('public.customer_number_seq')),
  'a1111111-e111-4111-8111-111111111101',
  'company',
  'SYNTHETIC_STARTER_111',
  'INT-STAGING-YES-E-STARTER111',
  'staging-harness+synthetic-starter-111-v2@noreply.aipify.internal',
  'XX',
  'en',
  'active',
  'staging',
  'synthetic-starter-111-v2',
  'UTC'
)
on conflict (id) do update
set
  company_id = excluded.company_id,
  company_name = excluded.company_name,
  organization_number = excluded.organization_number,
  email = excluded.email,
  country = excluded.country,
  status = 'active',
  environment_type = 'staging',
  slug = excluded.slug;

perform public._mta_sync_organization_from_customer(
  'a1111111-e111-4111-8111-111111111102'::uuid
);

if not exists (
  select 1
  from public.organizations o
  where o.id = 'a1111111-e111-4111-8111-111111111102'::uuid
) then
  raise exception 'YES_E_ORGANIZATION_SYNC_FAILED';
end if;

commit;

-- Next: staging_yes_e_synthetic_starter_111_assign_v1.sql
