-- READ-ONLY preflight — Space Pack products before bind
select product_key, publish_sale, publish_app, master_active
from public.csp_sales_products
where product_key in ('faq_space_pack', 'product_space_pack')
order by 1;

select product_key, variant_key, billing_interval, provider_price_id, purchasable, amount_minor
from public.csp_product_variant_prices
where product_key in ('faq_space_pack', 'product_space_pack')
order by 1, 3;
