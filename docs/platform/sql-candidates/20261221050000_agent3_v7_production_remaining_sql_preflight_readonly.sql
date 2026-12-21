-- READ-ONLY PREFLIGHT — Agent 3 remaining Production SQL. No writes.
-- Target: Production qbcqoixhrvhnuwphefvw only.
-- Missing writers/RPCs must be absent before apply. Dependencies must be present.
select jsonb_build_object(
  'optional_gp_rpc',
    to_regprocedure('public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)') is not null,
  'optional_merchant_rpc',
    to_regprocedure('public.persist_public_merchant_seller_optional_application_fields(uuid,text,text,text,text,text,text,text,text,text)') is not null,
  'kc_reader_list',
    to_regprocedure('public.list_app_portal_published_knowledge(text,text,text,integer,integer)') is not null,
  'kc_worker_start',
    to_regprocedure('public.start_platform_knowledge_translation_job(uuid)') is not null,
  'kc_bounded_list',
    to_regprocedure('public.list_platform_knowledge_admin_articles(text,jsonb,integer,integer,boolean)') is not null,
  'pending_inbox_helper',
    to_regprocedure('public._csp_messages_inbox_status_ok(text)') is not null,
  'glc_list_rpc',
    to_regprocedure('public.list_customer_active_language_definitions()') is not null,
  'glc_table',
    to_regclass('public.platform_language_definitions') is not null,
  'seller_company_helper',
    to_regprocedure('public._apsr271_company_for_seller_profile()') is not null,
  'support_access',
    to_regprocedure('public._apsr271_access_context()') is not null,
  'growth_partner_app_profiles',
    to_regclass('public.growth_partner_app_profiles') is not null,
  'sales_partner_seller_applications',
    to_regclass('public.sales_partner_seller_applications') is not null,
  'platform_knowledge_translation_jobs',
    to_regclass('public.platform_knowledge_translation_jobs') is not null,
  'knowledge_evolution_articles',
    to_regclass('public.knowledge_evolution_articles') is not null,
  'csp_list_partner_messages',
    to_regprocedure('public.csp_list_partner_messages(uuid,integer,text)') is not null,
  'support_paid_gate_present',
    case
      when to_regprocedure('public._apsr271_access_context()') is null then false
      else position('_apsf260_require_app_access' in pg_get_functiondef('public._apsr271_access_context()'::regprocedure)) > 0
    end
) as agent3_v7_production_remaining_sql_preflight;
