-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
select manifest_key, variant_key, billing_interval, amount_minor, provider_price_id
from public.aipify_stripe_live_storage_bindings_v1
order by capacity_gb, billing_interval;

select product_key, variant_key, billing_interval, provider_price_id, purchasable, amount_minor
from public.csp_product_variant_prices
where product_key = 'aipify_storage'
order by variant_key, billing_interval;

select count(*) as storage_bound_prices_expected_12
from public.csp_product_variant_prices
where product_key = 'aipify_storage'
  and provider = 'stripe'
  and provider_price_id is not null;
