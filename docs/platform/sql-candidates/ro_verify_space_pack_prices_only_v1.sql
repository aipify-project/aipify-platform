select product_key, variant_key, billing_interval, provider_price_id, provider_product_id,
       purchasable, amount_minor, vat_label, active
from public.csp_product_variant_prices
where product_key in ('faq_space_pack', 'product_space_pack')
order by product_key, billing_interval;
