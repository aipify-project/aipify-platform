-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- APPLY_BLOCKED_UNTIL_OWNER_YES: YES_PRODUCTION_LIVE_STRIPE_PRICES
-- AIPIFY Production LIVE Stripe catalog bind V1 — commercial (27) + Booking (12) + Rental (12) = 51
--
-- AUTHORITY
--   RO reconcile VERDICT=PASS (51/51) · starter month owner-confirmed
--   price_1Uh7ejJYPkrdM68VJQBydK4H / prod_ViYmbLiCW9Ziyi
--
-- EFFECTS (when applied)
--   1) Snapshot existing CSP provider_* bindings for rollback
--   2) Upsert authoritative binding ledger (51 rows)
--   3) Upsert CSP product / variant / price rows for mapped keys
--   4) Bind provider_price_id (+ provider_product_id when known)
--   5) purchasable=false for all NEW/non-starter binds; preserve existing
--      Sales Partner Starter month purchasable/publication and do NOT touch
--      subscriptions, invoices, licenses, Stripe Dashboard objects, or customers
--
-- NON-EFFECTS
--   No Stripe API writes · no duplicate Stripe products/prices · no checkout flag open
--   No customer subscription mutate · no entitlement revoke · no TEST price IDs
--
-- FORBIDDEN IDS
--   price_1Uh2xcJYPkrdM68VKKc4Y2hJ · prod_ViTvt43tRKdImX (Staging TEST)

do $$
declare
  v_starter_price text := 'price_1Uh7ejJYPkrdM68VJQBydK4H';
  v_starter_product text := 'prod_ViYmbLiCW9Ziyi';
  r record;
  v_preserve_purchasable boolean;
  v_preserve_offer_purchasable boolean;
begin
  if to_regclass('public.csp_sales_products') is null then
    raise exception 'csp_sales_products_missing';
  end if;
  if to_regclass('public.csp_product_variants') is null then
    raise exception 'csp_product_variants_missing';
  end if;
  if to_regclass('public.csp_product_variant_prices') is null then
    raise exception 'csp_product_variant_prices_missing';
  end if;

  -- Snapshot for rollback (idempotent replace of this pack's snapshot)
  create table if not exists public.aipify_stripe_live_catalog_bind_snapshot_v1 (
    product_key text not null,
    variant_key text not null,
    billing_interval text not null,
    currency text not null,
    provider text,
    provider_product_id text,
    provider_price_id text,
    purchasable boolean,
    active boolean,
    amount_minor bigint,
    snapshotted_at timestamptz not null default now(),
    primary key (product_key, variant_key, billing_interval, currency)
  );

  delete from public.aipify_stripe_live_catalog_bind_snapshot_v1;

  insert into public.aipify_stripe_live_catalog_bind_snapshot_v1 (
    product_key, variant_key, billing_interval, currency,
    provider, provider_product_id, provider_price_id,
    purchasable, active, amount_minor
  )
  select
    product_key, variant_key, billing_interval, currency,
    provider, provider_product_id, provider_price_id,
    purchasable, active, amount_minor
  from public.csp_product_variant_prices;

  create table if not exists public.aipify_stripe_live_price_catalog_bindings_v1 (
    manifest_key text primary key,
    product_key text not null,
    variant_key text not null,
    billing_interval text not null,
    currency text not null default 'NOK',
    amount_minor bigint not null,
    provider_price_id text not null,
    provider_product_id text,
    capacity_objects integer,
    bound_at timestamptz not null default now(),
    constraint aipify_stripe_live_price_catalog_bindings_v1_price_unique unique (provider_price_id)
  );

  -- Authoritative 51-row ledger
  insert into public.aipify_stripe_live_price_catalog_bindings_v1 (
    manifest_key, product_key, variant_key, billing_interval, currency,
    amount_minor, provider_price_id, provider_product_id, capacity_objects
  ) values
    ('sales_partner_starter_month', 'sales_partner_commercial', 'starter', 'month', 'NOK', 49900, 'price_1Uh7ejJYPkrdM68VJQBydK4H', 'prod_ViYmbLiCW9Ziyi', null),
    ('sales_partner_starter_year', 'sales_partner_commercial', 'starter', 'year', 'NOK', 538900, 'price_1UkRVZJYPkrdM68VKtoetdPL', 'prod_ViYmbLiCW9Ziyi', null),
    ('sales_partner_business_month', 'sales_partner_commercial', 'business', 'month', 'NOK', 149900, 'price_1UkRQzJYPkrdM68VBq58xn0d', null, null),
    ('sales_partner_business_year', 'sales_partner_commercial', 'business', 'year', 'NOK', 1618900, 'price_1UkRT9JYPkrdM68VqpMgtKho', null, null),
    ('sales_partner_professional_month', 'sales_partner_commercial', 'professional', 'month', 'NOK', 249900, 'price_1UkRAPJYPkrdM68VXX9MGReo', null, null),
    ('sales_partner_professional_year', 'sales_partner_commercial', 'professional', 'year', 'NOK', 2698900, 'price_1UkROgJYPkrdM68VjqUIFPMQ', null, null),
    ('sales_partner_enterprise_month', 'sales_partner_commercial', 'enterprise', 'month', 'NOK', 499900, 'price_1UkRXfJYPkrdM68VpkS5fyuA', null, null),
    ('sales_partner_enterprise_year', 'sales_partner_commercial', 'enterprise', 'year', 'NOK', 5398900, 'price_1UkRZdJYPkrdM68Vbmd2zs7y', null, null),
    ('buddy_web_standard_month', 'kompis_web', 'standard', 'month', 'NOK', 59900, 'price_1UkRdTJYPkrdM68Vbo2GsD5n', null, null),
    ('buddy_web_standard_year', 'kompis_web', 'standard', 'year', 'NOK', 599000, 'price_1UkRekJYPkrdM68VS9TtBCsH', null, null),
    ('buddy_web_pro_month', 'kompis_web', 'pro', 'month', 'NOK', 119900, 'price_1UkRhjJYPkrdM68VEAHGdI9j', null, null),
    ('buddy_web_pro_year', 'kompis_web', 'pro', 'year', 'NOK', 1199000, 'price_1UkRj4JYPkrdM68V9bQqVOAU', null, null),
    ('buddy_web_extra_standard_month', 'kompis_web_extra_standard', 'standard', 'month', 'NOK', 35940, 'price_1UkRpJJYPkrdM68V8OF35Sli', null, null),
    ('buddy_web_extra_standard_year', 'kompis_web_extra_standard', 'standard', 'year', 'NOK', 359400, 'price_1UkRpzJYPkrdM68VKG0yqUjR', null, null),
    ('buddy_web_extra_pro_month', 'kompis_web_extra_pro', 'standard', 'month', 'NOK', 71940, 'price_1UkRrWJYPkrdM68VhJtgAMWQ', null, null),
    ('buddy_web_extra_pro_year', 'kompis_web_extra_pro', 'standard', 'year', 'NOK', 719400, 'price_1UkRsNJYPkrdM68VA2guh8KM', null, null),
    ('buddy_business_starter_month', 'kompis_bedrift', 'starter', 'month', 'NOK', 79900, 'price_1UkS1cJYPkrdM68VXfw31KjA', null, null),
    ('buddy_business_starter_year', 'kompis_bedrift', 'starter', 'year', 'NOK', 799000, 'price_1UkS2LJYPkrdM68VRdZbE7j1', null, null),
    ('buddy_business_professional_month', 'kompis_bedrift', 'professional', 'month', 'NOK', 199900, 'price_1UkS4iJYPkrdM68Vc9LOwArM', null, null),
    ('buddy_business_professional_year', 'kompis_bedrift', 'professional', 'year', 'NOK', 1999000, 'price_1UkS63JYPkrdM68VaPI8iMXO', null, null),
    ('buddy_business_business_month', 'kompis_bedrift', 'business', 'month', 'NOK', 599900, 'price_1UkS7cJYPkrdM68ViMZtRqtM', null, null),
    ('buddy_business_business_year', 'kompis_bedrift', 'business', 'year', 'NOK', 5999000, 'price_1UkS8MJYPkrdM68VAxWx0VNx', null, null),
    ('buddy_business_enterprise_month', 'kompis_bedrift', 'enterprise', 'month', 'NOK', 1099900, 'price_1UkS9tJYPkrdM68VfzpdyXir', null, null),
    ('buddy_business_enterprise_year', 'kompis_bedrift', 'enterprise', 'year', 'NOK', 10999000, 'price_1UkSAaJYPkrdM68VrubJgKiB', null, null),
    ('buddy_business_extra_employee_month', 'kompis_bedrift_extra_employee', 'standard', 'month', 'NOK', 19900, 'price_1UkSDwJYPkrdM68VrGXYFZfK', null, null),
    ('buddy_business_extra_employee_year', 'kompis_bedrift_extra_employee', 'standard', 'year', 'NOK', 199000, 'price_1UkSEaJYPkrdM68V37MQDwLw', null, null),
    ('design_pack_one_time', 'design_pack', 'standard', 'one_time', 'NOK', 49900, 'price_1UkRu5JYPkrdM68VKnLrnxNj', null, null),
    ('booking_solo_month', 'aipify_booking', 'solo', 'month', 'NOK', 79900, 'price_1UkyKfJYPkrdM68VhltIUd5L', 'prod_VmXP667gRQSGB7', 5),
    ('booking_solo_year', 'aipify_booking', 'solo', 'year', 'NOK', 799000, 'price_1UkyLiJYPkrdM68VUf2wsb7Q', 'prod_VmXP667gRQSGB7', 5),
    ('booking_starter_month', 'aipify_booking', 'starter', 'month', 'NOK', 179900, 'price_1UkyNoJYPkrdM68VeBjc4HnJ', 'prod_VmXSklwuyQO7Ek', 15),
    ('booking_starter_year', 'aipify_booking', 'starter', 'year', 'NOK', 1799000, 'price_1UkyOzJYPkrdM68VU98coBLm', 'prod_VmXSklwuyQO7Ek', 15),
    ('booking_professional_month', 'aipify_booking', 'professional', 'month', 'NOK', 399000, 'price_1UkyR2JYPkrdM68VADZv5w65', 'prod_VmXWwx4yoOx9pA', 30),
    ('booking_professional_year', 'aipify_booking', 'professional', 'year', 'NOK', 3990000, 'price_1UkyS8JYPkrdM68VAUL5cZX7', 'prod_VmXWwx4yoOx9pA', 30),
    ('booking_business_month', 'aipify_booking', 'business', 'month', 'NOK', 499000, 'price_1UkyToJYPkrdM68VpeGTpTEW', 'prod_VmXY2qIfYZQUsQ', 45),
    ('booking_business_year', 'aipify_booking', 'business', 'year', 'NOK', 4990000, 'price_1UkyUxJYPkrdM68VToY3jYky', 'prod_VmXY2qIfYZQUsQ', 45),
    ('booking_premium_month', 'aipify_booking', 'premium', 'month', 'NOK', 799000, 'price_1UkyWsJYPkrdM68VKTj3nS8K', 'prod_VmXcxOR4qC8BLM', 70),
    ('booking_premium_year', 'aipify_booking', 'premium', 'year', 'NOK', 7990000, 'price_1UkyY4JYPkrdM68VlCC765qi', 'prod_VmXcxOR4qC8BLM', 70),
    ('booking_enterprise_month', 'aipify_booking', 'enterprise', 'month', 'NOK', 2000000, 'price_1UkyZWJYPkrdM68V1jiExq0R', 'prod_VmXewNzJUi8Lfb', 150),
    ('booking_enterprise_year', 'aipify_booking', 'enterprise', 'year', 'NOK', 20000000, 'price_1UkyavJYPkrdM68VKaEu9MPv', 'prod_VmXewNzJUi8Lfb', 150),
    ('rental_solo_month', 'aipify_rental', 'solo', 'month', 'NOK', 79900, 'price_1UlkTtJYPkrdM68VETb7JrMz', 'prod_VnLADCJ740Jhbz', 5),
    ('rental_solo_year', 'aipify_rental', 'solo', 'year', 'NOK', 799000, 'price_1UlkUqJYPkrdM68VA5bx99R9', 'prod_VnLADCJ740Jhbz', 5),
    ('rental_starter_month', 'aipify_rental', 'starter', 'month', 'NOK', 179900, 'price_1UlkXBJYPkrdM68VQXwebWJM', 'prod_VnLDpLQwo9nF1W', 15),
    ('rental_starter_year', 'aipify_rental', 'starter', 'year', 'NOK', 1799000, 'price_1UlkXxJYPkrdM68VbGRPqb5D', 'prod_VnLDpLQwo9nF1W', 15),
    ('rental_professional_month', 'aipify_rental', 'professional', 'month', 'NOK', 399000, 'price_1UlkZgJYPkrdM68VEbaZdqMD', 'prod_VnLGexgXKuHfXf', 30),
    ('rental_professional_year', 'aipify_rental', 'professional', 'year', 'NOK', 3990000, 'price_1UlkaHJYPkrdM68VCfmQqLk2', 'prod_VnLGexgXKuHfXf', 30),
    ('rental_business_month', 'aipify_rental', 'business', 'month', 'NOK', 499000, 'price_1UlkccJYPkrdM68Vkihr0h1p', 'prod_VnLJ59dGMs3b6f', 45),
    ('rental_business_year', 'aipify_rental', 'business', 'year', 'NOK', 4990000, 'price_1Ulkd9JYPkrdM68VvrA7apFV', 'prod_VnLJ59dGMs3b6f', 45),
    ('rental_premium_month', 'aipify_rental', 'premium', 'month', 'NOK', 799000, 'price_1Ulkf2JYPkrdM68VbsfpiMFK', 'prod_VnLLzGLB8kSMeX', 70),
    ('rental_premium_year', 'aipify_rental', 'premium', 'year', 'NOK', 7990000, 'price_1UlkfpJYPkrdM68VufRutDXk', 'prod_VnLLzGLB8kSMeX', 70),
    ('rental_enterprise_month', 'aipify_rental', 'enterprise', 'month', 'NOK', 2000000, 'price_1UlkhjJYPkrdM68VCp30KkXR', 'prod_VnLO3pH8XNiR89', 150),
    ('rental_enterprise_year', 'aipify_rental', 'enterprise', 'year', 'NOK', 20000000, 'price_1UlkjFJYPkrdM68VF4qZ2w3G', 'prod_VnLO3pH8XNiR89', 150)
  on conflict (manifest_key) do update set
    product_key = excluded.product_key,
    variant_key = excluded.variant_key,
    billing_interval = excluded.billing_interval,
    currency = excluded.currency,
    amount_minor = excluded.amount_minor,
    provider_price_id = excluded.provider_price_id,
    provider_product_id = excluded.provider_product_id,
    capacity_objects = excluded.capacity_objects,
    bound_at = now();

  if (select count(*) from public.aipify_stripe_live_price_catalog_bindings_v1) < 51 then
    raise exception 'stripe_live_catalog_bindings_incomplete';
  end if;

  if exists (
    select 1 from public.aipify_stripe_live_price_catalog_bindings_v1
    where provider_price_id in ('price_1Uh2xcJYPkrdM68VKKc4Y2hJ')
       or provider_product_id in ('prod_ViTvt43tRKdImX')
  ) then
    raise exception 'test_stripe_ids_forbidden_in_live_bind';
  end if;

  -- Preserve existing Starter month purchasable flag (active subscription must remain)
  select purchasable into v_preserve_purchasable
  from public.csp_product_variant_prices
  where product_key = 'sales_partner_commercial'
    and variant_key = 'starter'
    and billing_interval = 'month'
    and currency = 'NOK';

  if to_regclass('public.app_commerce_published_offers') is not null then
    select purchasable into v_preserve_offer_purchasable
    from public.app_commerce_published_offers
    where offer_id = 'sales_partner_commercial_starter_month_nok';
  end if;

  -- Ensure product shells (master_active; publish_sale stays false)
  for r in
    select distinct product_key,
      case
        when product_key = 'sales_partner_commercial' then 'AIP-SP-COMM'
        when product_key = 'kompis_web' then 'AIP-KW'
        when product_key = 'kompis_web_extra_standard' then 'AIP-KW-EX-STD'
        when product_key = 'kompis_web_extra_pro' then 'AIP-KW-EX-PRO'
        when product_key = 'kompis_bedrift' then 'AIP-KB'
        when product_key = 'kompis_bedrift_extra_employee' then 'AIP-KB-EX'
        when product_key = 'design_pack' then 'AIP-DESIGN-PACK'
        when product_key = 'aipify_booking' then 'AIP-BOOKING'
        when product_key = 'aipify_rental' then 'AIP-RENTAL'
        else upper(replace(product_key, '_', '-'))
      end as sku,
      case
        when product_key like 'kompis_web%' then 'website'
        when product_key like 'kompis_bedrift%' then 'workspace'
        when product_key = 'design_pack' then 'addon'
        when product_key = 'sales_partner_commercial' then 'sales_growth'
        when product_key in ('aipify_booking','aipify_rental') then 'operations'
        else 'commercial'
      end as product_type,
      case
        when product_key = 'sales_partner_commercial' then 'sales_growth'
        when product_key like 'kompis_%' then 'kompis'
        when product_key = 'design_pack' then 'addons'
        when product_key = 'aipify_booking' then 'booking'
        when product_key = 'aipify_rental' then 'rental'
        else 'commercial'
      end as category_id
    from public.aipify_stripe_live_price_catalog_bindings_v1
  loop
    insert into public.csp_sales_products (
      product_key, sku, fixed_commission_amount, currency,
      published, master_active, publish_app, publish_sale,
      commission_model, product_type, category_id, depends_on_product_keys, updated_at
    ) values (
      r.product_key, r.sku, 0, 'NOK',
      true, true, true, false,
      'fixed', r.product_type, r.category_id, '{}'::text[], now()
    )
    on conflict (product_key) do update set
      master_active = true,
      publish_app = true,
      -- never force publish_sale open
      publish_sale = public.csp_sales_products.publish_sale,
      currency = 'NOK',
      updated_at = now();
  end loop;

  -- Variants
  for r in
    select distinct product_key, variant_key, capacity_objects
    from public.aipify_stripe_live_price_catalog_bindings_v1
  loop
    insert into public.csp_product_variants (
      product_key, variant_key, admin_name, customer_label,
      sort_order, active, recommended,
      quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
      features, updated_at
    ) values (
      r.product_key,
      r.variant_key,
      initcap(replace(r.variant_key, '_', ' ')),
      initcap(replace(r.variant_key, '_', ' ')),
      case r.variant_key
        when 'solo' then 1 when 'starter' then 2 when 'standard' then 2
        when 'professional' then 3 when 'pro' then 3
        when 'business' then 4 when 'premium' then 5 when 'enterprise' then 6
        else 99
      end,
      true,
      (r.product_key = 'sales_partner_commercial' and r.variant_key = 'starter'),
      r.capacity_objects,
      case
        when r.product_key = 'sales_partner_commercial' then 'active_sellers'
        when r.product_key in ('aipify_booking','aipify_rental') then 'objects'
        else 'units'
      end,
      'unit_count',
      false,
      '[]'::jsonb,
      now()
    )
    on conflict (product_key, variant_key) do update set
      active = true,
      quota_value = coalesce(excluded.quota_value, public.csp_product_variants.quota_value),
      updated_at = now();
  end loop;

  -- Price binds (purchasable closed except preserved Starter month)
  for r in
    select * from public.aipify_stripe_live_price_catalog_bindings_v1
  loop
    insert into public.csp_product_variant_prices (
      product_key, variant_key, billing_interval, currency,
      amount_minor, amount_major, vat_label,
      provider, provider_product_id, provider_price_id,
      purchasable, active, updated_at
    ) values (
      r.product_key, r.variant_key, r.billing_interval, r.currency,
      r.amount_minor, (r.amount_minor::numeric / 100), 'exclusive',
      'stripe', r.provider_product_id, r.provider_price_id,
      case
        when r.product_key = 'sales_partner_commercial'
         and r.variant_key = 'starter'
         and r.billing_interval = 'month'
        then coalesce(v_preserve_purchasable, true)
        else false
      end,
      true,
      now()
    )
    on conflict (product_key, variant_key, billing_interval, currency) do update set
      amount_minor = excluded.amount_minor,
      amount_major = excluded.amount_major,
      vat_label = 'exclusive',
      provider = 'stripe',
      provider_product_id = coalesce(excluded.provider_product_id, public.csp_product_variant_prices.provider_product_id),
      provider_price_id = excluded.provider_price_id,
      purchasable = case
        when excluded.product_key = 'sales_partner_commercial'
         and excluded.variant_key = 'starter'
         and excluded.billing_interval = 'month'
        then coalesce(v_preserve_purchasable, public.csp_product_variant_prices.purchasable)
        else false
      end,
      active = true,
      updated_at = now();
  end loop;

  -- Ensure Starter month offer keeps LIVE price id; do not revoke purchasable if already true
  if to_regclass('public.app_commerce_published_offers') is not null then
    insert into public.app_commerce_published_offers (
      offer_id, product_key, category_id, title, description,
      features, amount, currency, billing_interval, market_code,
      stripe_price_id, trial_days, publication_status, purchasable,
      locales, updated_at
    ) values (
      'sales_partner_commercial_starter_month_nok',
      'sales_partner_commercial',
      'sales_growth',
      'Sales Partner Starter',
      'Sales Partner commercial license — 10 active sellers. Monthly, ex VAT, no binding period.',
      jsonb_build_array('10 active sellers'),
      499.00, 'NOK', 'month', 'DEFAULT',
      v_starter_price, 0,
      'published',
      coalesce(v_preserve_offer_purchasable, true),
      jsonb_build_object('en', jsonb_build_object('title', 'Sales Partner Starter')),
      now()
    )
    on conflict (offer_id) do update set
      stripe_price_id = v_starter_price,
      amount = 499.00,
      currency = 'NOK',
      billing_interval = 'month',
      purchasable = coalesce(v_preserve_offer_purchasable, public.app_commerce_published_offers.purchasable),
      publication_status = coalesce(public.app_commerce_published_offers.publication_status, 'published'),
      updated_at = now();
  end if;

  -- Guard: starter bind must match owner-confirmed LIVE ids
  if not exists (
    select 1 from public.csp_product_variant_prices
    where product_key = 'sales_partner_commercial'
      and variant_key = 'starter'
      and billing_interval = 'month'
      and currency = 'NOK'
      and provider_price_id = v_starter_price
      and coalesce(provider_product_id, v_starter_product) = v_starter_product
  ) then
    raise exception 'sales_partner_starter_month_live_bind_mismatch';
  end if;
end $$;
