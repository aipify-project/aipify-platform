-- VERIFY CANDIDATE — read-only. Staging auedugihkduoaikfusqe after forward apply.
-- Expect: both functions exist; anon+authenticated EXECUTE; no table grants added.

select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  has_function_privilege('anon', p.oid, 'execute') as anon_exec,
  has_function_privilege('authenticated', p.oid, 'execute') as auth_exec
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'get_public_sales_partner_recruitment_landing',
    'submit_public_sales_partner_seller_application'
  )
order by 1, 2;

-- Negative: unpublished/invalid slug fail closed
select public.get_public_sales_partner_recruitment_landing('') as invalid_empty;
select public.get_public_sales_partner_recruitment_landing('not-a-real-published-slug-zzz') as missing;
