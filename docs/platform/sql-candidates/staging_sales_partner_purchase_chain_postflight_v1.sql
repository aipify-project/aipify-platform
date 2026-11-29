-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — READ-ONLY postflight
-- AIPIFY Stripe V6 — Sales Partner owner-approved catalog + Starter bind checks
-- No writes. No Production. No payment. No manual license activation.

select
  (select count(*)::int from public.sales_partner_license_levels where active) as active_levels,
  (select count(*)::int from public.sales_partner_license_levels
     where license_level_key in ('starter','business','professional','enterprise')
       and price_amount_major is not null
       and max_active_sellers is not null
       and currency = 'NOK') as priced_standard_levels,
  (select count(*)::int from public.sales_partner_license_levels
     where license_level_key = 'custom'
       and price_amount_major is null
       and max_active_sellers is null) as custom_unconfigured,
  (select price_amount_major from public.sales_partner_license_levels
     where license_level_key = 'starter') as starter_price_major,
  (select max_active_sellers from public.sales_partner_license_levels
     where license_level_key = 'starter') as starter_seats,
  (select exists (
     select 1 from public.csp_sales_products
     where product_key = 'sales_partner_commercial' and publish_app
   )) as commerce_product,
  (select count(*)::int from public.csp_product_variants
     where product_key = 'sales_partner_commercial') as variants,
  (select provider_price_id from public.csp_product_variant_prices
     where product_key = 'sales_partner_commercial'
       and variant_key = 'starter' and billing_interval = 'month' and currency = 'NOK')
    as starter_stripe_price_id,
  (select purchasable from public.csp_product_variant_prices
     where product_key = 'sales_partner_commercial'
       and variant_key = 'starter' and billing_interval = 'month' and currency = 'NOK')
    as starter_purchasable,
  (select purchasable from public.csp_product_variant_prices
     where product_key = 'sales_partner_commercial'
       and variant_key = 'custom' and billing_interval = 'month') as custom_purchasable,
  (select purchasable and publication_status = 'published'
     from public.app_commerce_published_offers
     where offer_id = 'sales_partner_commercial_starter_month_nok') as starter_offer_live,
  (select to_regprocedure(
     'public.activate_sales_partner_commercial_license_from_payment(uuid,text,text,text,uuid)'
   ) is not null) as activate_rpc,
  (select to_regprocedure('public.upsert_sales_partner_license_level(text,text,integer,text,numeric,boolean)')
     is not null) as admin_upsert_rpc,
  (select to_regprocedure('public.list_sales_partner_license_levels()') is not null)
    as list_levels_rpc,
  (select count(*)::int from public.sales_partner_program_licenses) as licenses,
  (select count(*)::int from public.sales_partner_program_memberships where status = 'active')
    as active_memberships;

-- Expect after full Staging YES apply + Stripe sentinel filled:
--   priced_standard_levels = 4
--   custom_unconfigured = 1
--   starter_price_major = 499.00 / starter_seats = 10
--   starter_stripe_price_id like price_%
--   starter_purchasable = true / custom_purchasable = false
--   starter_offer_live = true
--   activate_rpc / admin_upsert_rpc / list_levels_rpc = true
--   licenses / memberships = 0 until verified Sandbox payment (auto-grant only)
