-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
-- Expected: 4 bindings · purchasable=false · FAQ quota 3000 · Product quota 50

select manifest_key, product_key, variant_key, billing_interval, amount_minor,
       provider_price_id, capacity_units, capacity_unit
from public.aipify_stripe_live_space_pack_bindings_v1
order by product_key, billing_interval;

select product_key, variant_key, quota_value, quota_unit, quota_kind, active
from public.csp_product_variants
where product_key in ('faq_space_pack', 'product_space_pack')
order by product_key, variant_key;

select product_key, variant_key, billing_interval, provider_price_id, provider_product_id,
       purchasable, amount_minor, vat_label, active
from public.csp_product_variant_prices
where product_key in ('faq_space_pack', 'product_space_pack')
order by product_key, billing_interval;

select count(*) as space_pack_bound_prices_expected_4
from public.csp_product_variant_prices
where product_key in ('faq_space_pack', 'product_space_pack')
  and provider = 'stripe'
  and provider_price_id is not null
  and purchasable = false;

select count(*) as faq_capacity_3000_ok
from public.csp_product_variants
where product_key = 'faq_space_pack'
  and variant_key = 'plus_3000'
  and quota_value = 3000
  and quota_unit = 'faq_entries';

select count(*) as product_capacity_50_ok
from public.csp_product_variants
where product_key = 'product_space_pack'
  and variant_key = 'plus_50'
  and quota_value = 50
  and quota_unit = 'active_main_products';

select product_key, publish_sale, publish_app, master_active
from public.csp_sales_products
where product_key in ('faq_space_pack', 'product_space_pack')
order by product_key;
