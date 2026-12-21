-- Staging authorization checks — run AFTER CTE repair SQL is applied.
-- No writes. Does not publish content.
select jsonb_build_object(
  'list_reader_present',
    to_regprocedure('public.list_app_portal_published_knowledge(text,text,text,integer,integer)') is not null,
  'get_reader_present',
    to_regprocedure('public.get_app_portal_published_knowledge_article(text,text)') is not null,
  'authenticated_can_list',
    has_function_privilege('authenticated', 'public.list_app_portal_published_knowledge(text,text,text,integer,integer)', 'execute'),
  'anon_cannot_list',
    not has_function_privilege('anon', 'public.list_app_portal_published_knowledge(text,text,text,integer,integer)', 'execute'),
  'audience_requires_app_customer',
    position('app_customer' in pg_get_functiondef('public._app_kc_audience_allowed(text[])'::regprocedure)) > 0,
  'audience_excludes_public_aipify',
    position('public_aipify' in pg_get_functiondef('public._app_kc_audience_allowed(text[])'::regprocedure)) > 0,
  'audience_excludes_platform_admin',
    position('platform_admin' in pg_get_functiondef('public._app_kc_audience_allowed(text[])'::regprocedure)) > 0,
  'eligibility_requires_classified_faq',
    position('classified' in pg_get_functiondef('public._app_kc_article_eligible(text[],text,text[],text)'::regprocedure)) > 0
    and position('faq_display' in pg_get_functiondef('public._app_kc_article_eligible(text[],text,text[],text)'::regprocedure)) > 0,
  'published_only',
    position('published' in pg_get_functiondef('public.list_app_portal_published_knowledge(text,text,text,integer,integer)'::regprocedure)) > 0,
  'list_reader_keeps_cte_scope',
    position('into v_total, v_items, v_categories' in pg_get_functiondef('public.list_app_portal_published_knowledge(text,text,text,integer,integer)'::regprocedure)) > 0
) as knowledge_authz_cte_repair;
