-- READ-ONLY verification — Production qbcqoixhrvhnuwphefvw
-- Safe to run before/after apply. No writes.

-- 1) Binding ledger completeness
select 'bindings_count' as check_id, count(*)::int as value,
       (count(*) = 51) as ok
from public.aipify_stripe_live_price_catalog_bindings_v1;

select 'bindings_unique_prices' as check_id, count(distinct provider_price_id)::int as value,
       (count(distinct provider_price_id) = 51) as ok
from public.aipify_stripe_live_price_catalog_bindings_v1;

-- 2) Starter month LIVE ids
select 'starter_month_csp' as check_id,
       provider_price_id, provider_product_id, amount_minor, purchasable, active,
       (provider_price_id = 'price_1Uh7ejJYPkrdM68VJQBydK4H'
        and coalesce(provider_product_id,'') in ('','prod_ViYmbLiCW9Ziyi')
        and amount_minor = 49900) as ok
from public.csp_product_variant_prices
where product_key = 'sales_partner_commercial'
  and variant_key = 'starter'
  and billing_interval = 'month'
  and currency = 'NOK';

-- 3) No Staging TEST ids
select 'forbidden_test_ids' as check_id, count(*)::int as value,
       (count(*) = 0) as ok
from public.csp_product_variant_prices
where provider_price_id = 'price_1Uh2xcJYPkrdM68VKKc4Y2hJ'
   or provider_product_id = 'prod_ViTvt43tRKdImX';

-- 4) Booking + Rental present and not purchasable (checkout remains closed)
select 'booking_rental_bound' as check_id, count(*)::int as value,
       (count(*) = 24) as ok
from public.aipify_stripe_live_price_catalog_bindings_v1
where product_key in ('aipify_booking','aipify_rental');

select 'booking_rental_purchasable_closed' as check_id, count(*)::int as open_count,
       (count(*) = 0) as ok
from public.csp_product_variant_prices
where product_key in ('aipify_booking','aipify_rental')
  and purchasable = true;

-- 5) Snapshot exists (post-apply)
select 'snapshot_present' as check_id,
       to_regclass('public.aipify_stripe_live_catalog_bind_snapshot_v1') is not null as ok;
