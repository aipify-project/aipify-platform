select product_key, variant_key, quota_value, quota_unit, quota_kind, active
from public.csp_product_variants
where product_key in ('faq_space_pack', 'product_space_pack')
order by product_key, variant_key;
