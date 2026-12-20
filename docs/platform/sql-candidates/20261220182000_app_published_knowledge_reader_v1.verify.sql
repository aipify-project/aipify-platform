-- Protected SQL YES — no writes.
select jsonb_build_object(
  'list_reader_present',
    to_regprocedure('public.list_app_portal_published_knowledge(text,text,text,integer,integer)') is not null,
  'get_reader_present',
    to_regprocedure('public.get_app_portal_published_knowledge_article(text,text)') is not null,
  'audience_excludes_platform',
    position('platform_admin' in pg_get_functiondef('public._app_kc_audience_allowed(text[])'::regprocedure)) > 0,
  'no_paid_license_gate',
    position('_apsf260_require_app_access' in pg_get_functiondef('public.list_app_portal_published_knowledge(text,text,text,integer,integer)'::regprocedure)) = 0,
  'published_only',
    position('published' in pg_get_functiondef('public.list_app_portal_published_knowledge(text,text,text,integer,integer)'::regprocedure)) > 0
) as verify_app_knowledge_reader;
