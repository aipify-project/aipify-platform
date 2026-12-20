-- READ ONLY. Run on Staging after the three FORWARD packs are applied.
-- All flags must be true. Production is excluded from this pack.
select jsonb_build_object(
  'seller', (
    select jsonb_build_object(
      'gp_rpc', to_regprocedure('public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)') is not null,
      'merchant_rpc', to_regprocedure('public.persist_public_merchant_seller_optional_application_fields(uuid,text,text,text,text,text,text,text,text,text)') is not null,
      'merchant_detail_rpc', to_regprocedure('public.get_own_tenant_sales_partner_seller_application_detail(uuid)') is not null,
      'merchant_sales_background', exists (
        select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name = 'sales_partner_seller_applications'
          and column_name = 'sales_background'
      ),
      'merchant_gender', exists (
        select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name = 'sales_partner_seller_applications'
          and column_name = 'gender'
      ),
      'merchant_rpc_binds_landing', exists (
        select 1
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname = 'persist_public_merchant_seller_optional_application_fields'
          and pg_get_functiondef(p.oid) like '%recruitment_landing_id%'
          and pg_get_functiondef(p.oid) like '%l.slug = v_slug%'
      ),
      'merchant_detail_binds_tenant_program', exists (
        select 1
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public'
          and p.proname = 'get_own_tenant_sales_partner_seller_application_detail'
          and pg_get_functiondef(p.oid) like '%owner_tenant_id = v_org%'
          and pg_get_functiondef(p.oid) like '%program_id = v_program%'
      )
    )
  ),
  'kc_worker', (
    select jsonb_build_object(
      'get_job', to_regprocedure('public.get_platform_knowledge_translation_job(uuid)') is not null,
      'start_job', to_regprocedure('public.start_platform_knowledge_translation_job(uuid)') is not null,
      'record_unit', to_regprocedure('public.record_platform_knowledge_translation_unit(jsonb)') is not null,
      'jobs_table', to_regclass('public.platform_knowledge_translation_jobs') is not null,
      'units_table', to_regclass('public.platform_knowledge_translation_units') is not null
    )
  ),
  'kc_list', (
    select jsonb_build_object(
      'list_articles', to_regprocedure('public.list_platform_knowledge_admin_articles(text,jsonb,integer,integer,boolean)') is not null,
      'compact_action', to_regprocedure('public.record_platform_knowledge_admin_action(jsonb)') is not null,
      'kind_helper', to_regprocedure('public._kc_admin_article_kind(public.knowledge_evolution_articles)') is not null,
      'locale_helper', to_regprocedure('public._kc_admin_article_locale(public.knowledge_evolution_articles)') is not null,
      'existing_action', to_regprocedure('public.record_knowledge_evolution_action(jsonb)') is not null,
      'existing_center', to_regprocedure('public.get_knowledge_evolution_center(jsonb)') is not null
    )
  ),
  'grants', (
    select jsonb_build_object(
      'gp_rpc_authenticated', has_function_privilege('authenticated', 'public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)', 'execute'),
      'gp_rpc_anon', has_function_privilege('anon', 'public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)', 'execute'),
      'merchant_detail_authenticated', has_function_privilege('authenticated', 'public.get_own_tenant_sales_partner_seller_application_detail(uuid)', 'execute'),
      'merchant_detail_anon', has_function_privilege('anon', 'public.get_own_tenant_sales_partner_seller_application_detail(uuid)', 'execute'),
      'kc_get_authenticated', has_function_privilege('authenticated', 'public.get_platform_knowledge_translation_job(uuid)', 'execute'),
      'kc_get_anon', has_function_privilege('anon', 'public.get_platform_knowledge_translation_job(uuid)', 'execute')
    )
  )
) as verify;
