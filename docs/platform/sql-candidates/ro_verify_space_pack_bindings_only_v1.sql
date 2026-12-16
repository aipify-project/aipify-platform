select manifest_key, product_key, variant_key, billing_interval, amount_minor,
       provider_price_id, capacity_units, capacity_unit
from public.aipify_stripe_live_space_pack_bindings_v1
order by product_key, billing_interval;
