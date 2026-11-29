-- PREPARED_ONLY — Staging read-only postflight after YES apply (no mutations).
-- Run via Supabase SQL editor / psql against auedugihkduoaikfusqe after seed.

select
  to_regprocedure('public._presence_tenant_for_auth()') is not null as presence_helper,
  to_regprocedure('public.get_app_commerce_published_catalog()') is not null as catalog_rpc,
  to_regclass('public.app_commerce_published_offers') is not null as offers_table;

select product_key, variant_key, active, recommended
from public.csp_product_variants
where product_key = 'kompis_web' and variant_key = 'kompis_web_standard';

select product_key, variant_key, billing_interval, currency,
       amount_minor, amount_major, purchasable,
       (provider_price_id like 'price_%') as provider_price_looks_valid,
       length(provider_price_id) as provider_price_len
from public.csp_product_variant_prices
where product_key = 'kompis_web' and variant_key = 'kompis_web_standard';

select offer_id, product_key, amount, currency, billing_interval,
       publication_status, purchasable,
       (stripe_price_id like 'price_%') as stripe_price_looks_valid
from public.app_commerce_published_offers
where offer_id = 'kompis_web_standard_month_nok';

select publish_app, publish_sale, published
from public.csp_sales_products
where product_key = 'kompis_web';
