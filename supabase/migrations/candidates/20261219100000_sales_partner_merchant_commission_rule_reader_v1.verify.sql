select jsonb_build_object(
  'reader_rpc', to_regprocedure('public.get_sales_partner_merchant_commission_rule(text)') is not null,
  'upsert_rpc', to_regprocedure('public.upsert_sales_partner_merchant_commission_rule(text,text,bigint,text,integer,integer,text)') is not null,
  'rules_table', to_regclass('public.sales_partner_merchant_commission_rules') is not null
) as r;
