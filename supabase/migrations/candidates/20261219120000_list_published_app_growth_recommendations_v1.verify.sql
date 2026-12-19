-- Verify list_published_app_growth_recommendations_v1
-- Read-only checks. Do not apply without exact owner YES.

select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'list_published_app_growth_recommendations';

select
  has_function_privilege('anon', 'public.list_published_app_growth_recommendations(text,text)', 'execute') as anon_execute,
  has_function_privilege('authenticated', 'public.list_published_app_growth_recommendations(text,text)', 'execute') as authenticated_execute;
