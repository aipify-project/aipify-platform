select jsonb_build_object(
  'unpublish_rpc', to_regprocedure('public.unpublish_sales_partner_merchant_product(uuid,boolean,text)') is not null,
  'publish_rpc', to_regprocedure('public.publish_sales_partner_merchant_product(uuid,boolean,text)') is not null,
  'archive_rpc', to_regprocedure('public.archive_sales_partner_merchant_product(uuid,boolean,text)') is not null
) as r;
