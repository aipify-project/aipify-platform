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
) as verify;
