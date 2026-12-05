-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe — DO NOT APPLY without YES_E cleanup approval.
-- Removes synthetic Starter 111 fixtures only. No Production. No unrelated tenants.

begin;

delete from public.subscriptions
where customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid;

-- Organization row synced from customer (same id)
delete from public.organizations
where id = 'a1111111-e111-4111-8111-111111111102'::uuid
  and lower(coalesce(slug, '')) = 'synthetic-starter-111-v2';

delete from public.customers
where id = 'a1111111-e111-4111-8111-111111111102'::uuid
  and organization_number = 'INT-STAGING-YES-E-STARTER111';

delete from public.companies
where id = 'a1111111-e111-4111-8111-111111111101'::uuid
  and slug = 'synthetic-starter-111-v2';

-- Post counts must return 0:
-- select count(*) from public.subscriptions where customer_id = 'a1111111-e111-4111-8111-111111111102';
-- select count(*) from public.customers where id = 'a1111111-e111-4111-8111-111111111102';
-- select count(*) from public.companies where id = 'a1111111-e111-4111-8111-111111111101';

commit;
