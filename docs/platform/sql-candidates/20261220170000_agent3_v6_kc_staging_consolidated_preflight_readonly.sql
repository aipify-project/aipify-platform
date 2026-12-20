-- READ ONLY. Staging auedugihkduoaikfusqe preflight for the consolidated pack.
-- Does not apply SQL, write rows, send mail, or call paid providers.
select jsonb_build_object(
  'gp_optional_rpc', to_regprocedure('public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)') is not null,
  'merchant_optional_rpc', to_regprocedure('public.persist_public_merchant_seller_optional_application_fields(uuid,text,text,text,text,text,text,text,text,text)') is not null,
  'merchant_detail_rpc', to_regprocedure('public.get_own_tenant_sales_partner_seller_application_detail(uuid)') is not null,
  'kc_get_job', to_regprocedure('public.get_platform_knowledge_translation_job(uuid)') is not null,
  'kc_start_job', to_regprocedure('public.start_platform_knowledge_translation_job(uuid)') is not null,
  'kc_record_unit', to_regprocedure('public.record_platform_knowledge_translation_unit(jsonb)') is not null,
  'kc_list_articles', to_regprocedure('public.list_platform_knowledge_admin_articles(text,jsonb,integer,integer,boolean)') is not null,
  'kc_compact_action', to_regprocedure('public.record_platform_knowledge_admin_action(jsonb)') is not null,
  'gp_profile_metadata', exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'growth_partner_app_profiles'
      and column_name = 'profile_metadata'
  ),
  'merchant_applications', to_regclass('public.sales_partner_seller_applications') is not null,
  'merchant_landings', to_regclass('public.sales_partner_recruitment_landings') is not null,
  'kc_jobs_table', to_regclass('public.platform_knowledge_translation_jobs') is not null,
  'kc_units_table', to_regclass('public.platform_knowledge_translation_units') is not null,
  'kc_articles_table', to_regclass('public.knowledge_evolution_articles') is not null
) as preflight;
