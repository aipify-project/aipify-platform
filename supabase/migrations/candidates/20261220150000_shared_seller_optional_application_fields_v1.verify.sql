select jsonb_build_object(
  'gp_rpc', to_regprocedure('public.persist_own_public_seller_optional_application_fields(text,text,text,text,text,text)') is not null,
  'merchant_rpc', to_regprocedure('public.persist_public_merchant_seller_optional_application_fields(uuid,text,text,text,text,text,text,text,text)') is not null,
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
  )
) as verify;
