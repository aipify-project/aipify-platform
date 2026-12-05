-- CANDIDATE ONLY — Staging auedugihkduoaikfusqe — DO NOT APPLY without exact YES_E cleanup approval.
-- Removes synthetic Starter 1/1/1 fixtures only. No Production. No cascade to unrelated tenants.

begin;

delete from public.subscriptions
where customer_id = 'a1111111-e111-4111-8111-111111111102';

delete from public.customers
where id = 'a1111111-e111-4111-8111-111111111102';

delete from public.companies
where id = 'a1111111-e111-4111-8111-111111111101'
  and slug = 'synthetic-starter-111-v2';

-- Post counts must return 0 for the synthetic IDs above.

commit;
