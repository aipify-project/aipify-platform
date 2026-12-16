select
  (select count(*) from public.csp_product_variant_prices
   where product_key in ('faq_space_pack', 'product_space_pack')
     and provider = 'stripe'
     and provider_price_id is not null
     and purchasable = false) as space_pack_bound_prices_expected_4,
  (select count(*) from public.csp_product_variants
   where product_key = 'faq_space_pack'
     and variant_key = 'plus_3000'
     and quota_value = 3000
     and quota_unit = 'faq_entries') as faq_capacity_3000_ok,
  (select count(*) from public.csp_product_variants
   where product_key = 'product_space_pack'
     and variant_key = 'plus_50'
     and quota_value = 50
     and quota_unit = 'active_main_products') as product_capacity_50_ok;
