-- READ ONLY verify for bounded Knowledge Center admin list/action RPCs.
select
  to_regprocedure('public.list_platform_knowledge_admin_articles(text,jsonb,integer,integer,boolean)') is not null as list_articles,
  to_regprocedure('public.record_platform_knowledge_admin_action(jsonb)') is not null as compact_action,
  to_regprocedure('public._kc_admin_article_kind(public.knowledge_evolution_articles)') is not null as kind_helper,
  to_regprocedure('public._kc_admin_article_locale(public.knowledge_evolution_articles)') is not null as locale_helper,
  to_regprocedure('public.record_knowledge_evolution_action(jsonb)') is not null as existing_action,
  to_regprocedure('public.get_knowledge_evolution_center(jsonb)') is not null as existing_center;
