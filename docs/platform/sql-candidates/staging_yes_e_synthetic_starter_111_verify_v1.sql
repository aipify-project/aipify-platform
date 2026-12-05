-- CANDIDATE ONLY — Staging verify queries (read-only). Safe after YES_E seed.
-- Target: auedugihkduoaikfusqe

select 'plans_starter' as check_id, max_users, max_installations, max_domains
from public.plans where plan_key = 'starter';

select 'synthetic_sub' as check_id, customer_id::text, plan_key, billing_cycle,
       max_users, max_installations, max_domains, status
from public.subscriptions
where customer_id = 'a1111111-e111-4111-8111-111111111102';

-- Expected: plan_key=starter, max_*=1/1/1

select 'assert_install_gate' as check_id,
       pg_get_functiondef('public.assert_license_capacity(uuid,boolean,boolean,text)'::regprocedure)
       like '%max_installations%' as checks_installations,
       pg_get_functiondef('public.assert_license_capacity(uuid,boolean,boolean,text)'::regprocedure)
       like '%max_users%' as checks_users;

-- Expected: checks_installations=true, checks_users=false (current Core)
