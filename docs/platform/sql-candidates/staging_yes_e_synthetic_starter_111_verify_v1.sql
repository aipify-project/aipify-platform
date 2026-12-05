-- CANDIDATE ONLY — Staging verify (read-only). Safe after YES_E assign.
-- Target: auedugihkduoaikfusqe

select 'plans_starter' as check_id, max_users, max_installations, max_domains
from public.plans
where plan_key = 'starter'
  and is_active = true
order by case lower(billing_cycle) when 'monthly' then 1 else 2 end
limit 1;
-- Expected: max_users=1, max_installations=1

select 'synthetic_sub' as check_id,
       customer_id::text,
       plan_key,
       billing_cycle,
       product_package_key,
       max_users,
       max_installations,
       max_domains,
       status
from public.subscriptions
where customer_id = 'a1111111-e111-4111-8111-111111111102'::uuid;
-- Expected: billing_cycle=lifetime, product_package_key=starter, max_users=1, max_installations=1

select 'yes_g_helper' as check_id,
       exists (
         select 1 from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public'
           and p.proname = '_resolve_product_package_capacity'
       ) as helper_present,
       (
         select max_users from public._resolve_product_package_capacity('starter')
       ) as starter_max_users,
       (
         select max_installations from public._resolve_product_package_capacity('starter')
       ) as starter_max_installations;

select 'assign_rpc_arity' as check_id,
       pg_get_function_identity_arguments(p.oid) as args
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'set_platform_portal_customer_commercial_plan';
-- Expected: includes p_product_package_key text

select 'assert_install_gate' as check_id,
       pg_get_functiondef('public.assert_license_capacity(uuid,boolean,boolean,text)'::regprocedure)
         like '%max_installations%' as checks_installations,
       pg_get_functiondef('public.assert_license_capacity(uuid,boolean,boolean,text)'::regprocedure)
         like '%max_users%' as checks_users;
-- Expected: checks_installations=true, checks_users=false (current Core)

-- SP lane untouched smoke (no synthetic SP row required)
select 'sp_rpc_present' as check_id,
       exists (
         select 1 from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public'
           and p.proname = 'activate_sales_partner_commercial_license_from_payment'
       ) as sp_activate_present;
