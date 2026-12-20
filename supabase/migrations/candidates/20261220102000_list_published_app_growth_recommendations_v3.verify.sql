-- Verify published APP growth recommendations V3. Read-only.

select jsonb_build_object(
  'function_present', to_regprocedure('public.list_published_app_growth_recommendations(text,text)') is not null,
  'lifecycle_helper', to_regprocedure('public._core_customer_relation_denied(text)') is not null,
  'anon_execute', has_function_privilege('anon', 'public.list_published_app_growth_recommendations(text,text)', 'execute'),
  'authenticated_execute', has_function_privilege('authenticated', 'public.list_published_app_growth_recommendations(text,text)', 'execute'),
  'filters_recipient_audience', (
    select pg_get_functiondef(p.oid) like '%v_is_seller%'
       and pg_get_functiondef(p.oid) like '%v_is_customer%'
       and pg_get_functiondef(p.oid) like '%_core_customer_relation_denied%'
       and pg_get_functiondef(p.oid) like '%_irp_user_account_ok%'
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'list_published_app_growth_recommendations'
  )
) as verify;
