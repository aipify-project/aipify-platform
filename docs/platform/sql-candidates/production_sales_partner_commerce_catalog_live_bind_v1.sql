-- PREPARED_ONLY — Production qbcqoixhrvhnuwphefvw ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Commercial Production — Sales Partner LIVE Stripe bind (Starter only)
--
-- PREREQS (YES_PROD_SQL_A_SCHEMA_CHAIN 1–8 applied first)
--
-- REPLACE before apply (owner YES_PROD_SQL_B names exact IDs):
--   REPLACE_WITH_STRIPE_LIVE_PRODUCT_ID
--   REPLACE_WITH_STRIPE_LIVE_PRICE_ID
-- Server retrieve MUST prove livemode=true, NOK 49900, month, exclusive.
--
-- FORBIDDEN: Staging TEST ids prod_ViTvt43tRKdImX / price_1Uh2xcJYPkrdM68VKKc4Y2hJ
-- FORBIDDEN: website_kompis / Kompis catalog mutation
-- Only Starter purchasable. Higher tiers catalog-priced, purchasable=false.
-- custom: no auto-checkout.
--
-- NON-EFFECTS until owner YES: No apply. No payment. No manual license.

do $$
declare
  v_starter_price_id text := trim('REPLACE_WITH_STRIPE_LIVE_PRICE_ID');
  v_starter_product_id text := trim('REPLACE_WITH_STRIPE_LIVE_PRODUCT_ID');
  r record;
begin
  if v_starter_price_id in (
    'REPLACE_WITH_STRIPE_LIVE_PRICE_ID',
    'price_1Uh2xcJYPkrdM68VKKc4Y2hJ'
  ) or v_starter_price_id not like 'price_%' then
    raise exception 'stripe_live_price_id_required_before_apply';
  end if;
  if v_starter_product_id in (
    'REPLACE_WITH_STRIPE_LIVE_PRODUCT_ID',
    'prod_ViTvt43tRKdImX'
  ) or v_starter_product_id not like 'prod_%' then
    raise exception 'stripe_live_product_id_required_before_apply';
  end if;

  if to_regclass('public.app_commerce_published_offers') is null then
    raise exception 'app_commerce_published_offers_missing';
  end if;
  if to_regclass('public.csp_product_variants') is null then
    raise exception 'csp_product_variants_missing';
  end if;
  if not exists (
    select 1 from public.sales_partner_license_levels
    where license_level_key = 'starter'
      and price_amount_major = 499.00
      and max_active_sellers = 10
      and currency = 'NOK'
  ) then
    raise exception 'starter_license_level_catalog_missing_or_mismatch';
  end if;

  insert into public.csp_sales_products (
    product_key,
    sku,
    fixed_commission_amount,
    currency,
    published,
    master_active,
    publish_app,
    publish_sale,
    commission_model,
    product_type,
    category_id,
    depends_on_product_keys,
    updated_at
  ) values (
    'sales_partner_commercial',
    'AIP-SP-COMM',
    0,
    'NOK',
    true,
    true,
    true,
    false,
    'fixed',
    'sales_growth',
    'sales_growth',
    '{}'::text[],
    now()
  )
  on conflict (product_key) do update set
    sku = excluded.sku,
    master_active = true,
    publish_app = true,
    publish_sale = false,
    product_type = 'sales_growth',
    category_id = 'sales_growth',
    currency = 'NOK',
    updated_at = now();

  for r in
    select * from (
      values
        ('starter', 'Starter', 'Sales Partner Starter', 1, 10::numeric, true),
        ('business', 'Business', 'Sales Partner Business', 2, 50::numeric, true),
        ('professional', 'Professional', 'Sales Partner Professional', 3, 100::numeric, true),
        ('enterprise', 'Enterprise', 'Sales Partner Enterprise', 4, 250::numeric, true),
        ('custom', 'Custom', 'Sales Partner Custom', 5, null::numeric, true)
    ) as v(variant_key, admin_name, customer_label, sort_order, seats, active)
  loop
    insert into public.csp_product_variants (
      product_key, variant_key, admin_name, customer_label,
      sort_order, active, recommended,
      quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
      features, updated_at
    ) values (
      'sales_partner_commercial', r.variant_key, r.admin_name, r.customer_label,
      r.sort_order, r.active, (r.variant_key = 'starter'),
      r.seats, 'active_sellers', 'unit_count', false,
      jsonb_build_array(
        'Same functionality on all levels',
        'Monthly subscription',
        'No binding period',
        'Prices exclusive of VAT'
      ),
      now()
    )
    on conflict (product_key, variant_key) do update set
      admin_name = excluded.admin_name,
      customer_label = excluded.customer_label,
      sort_order = excluded.sort_order,
      active = excluded.active,
      recommended = excluded.recommended,
      quota_value = excluded.quota_value,
      quota_unit = excluded.quota_unit,
      quota_kind = excluded.quota_kind,
      features = excluded.features,
      updated_at = now();
  end loop;

  insert into public.csp_product_variant_prices (
    product_key, variant_key, billing_interval, currency,
    amount_minor, amount_major, vat_label,
    provider, provider_product_id, provider_price_id,
    purchasable, active, updated_at
  ) values
    ('sales_partner_commercial', 'starter', 'month', 'NOK',
     49900, 499.00, 'exclusive', 'stripe', v_starter_product_id, v_starter_price_id, true, true, now()),
    ('sales_partner_commercial', 'business', 'month', 'NOK',
     149900, 1499.00, 'exclusive', 'stripe', null, null, false, true, now()),
    ('sales_partner_commercial', 'professional', 'month', 'NOK',
     249900, 2499.00, 'exclusive', 'stripe', null, null, false, true, now()),
    ('sales_partner_commercial', 'enterprise', 'month', 'NOK',
     499900, 4999.00, 'exclusive', 'stripe', null, null, false, true, now())
  on conflict (product_key, variant_key, billing_interval, currency) do update set
    amount_minor = excluded.amount_minor,
    amount_major = excluded.amount_major,
    vat_label = excluded.vat_label,
    provider = excluded.provider,
    provider_product_id = coalesce(excluded.provider_product_id, public.csp_product_variant_prices.provider_product_id),
    provider_price_id = coalesce(excluded.provider_price_id, public.csp_product_variant_prices.provider_price_id),
    purchasable = excluded.purchasable,
    active = excluded.active,
    updated_at = now();

  insert into public.csp_product_variant_prices (
    product_key, variant_key, billing_interval, currency,
    amount_minor, amount_major, vat_label,
    provider, provider_product_id, provider_price_id,
    purchasable, active, updated_at
  ) values (
    'sales_partner_commercial', 'custom', 'month', 'NOK',
    null, null, 'exclusive',
    null, null, null,
    false, true, now()
  )
  on conflict (product_key, variant_key, billing_interval, currency) do update set
    amount_minor = null,
    amount_major = null,
    provider_price_id = null,
    purchasable = false,
    active = true,
    updated_at = now();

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
    jsonb_build_array(
      '10 active sellers',
      'Same functionality on all levels',
      'Monthly subscription — no binding period'
    ),
    499.00,
    'NOK',
    'month',
    'DEFAULT',
    v_starter_price_id,
    0,
    'published',
    true,
    jsonb_build_object(
      'no', jsonb_build_object('title', 'Sales Partner Starter'),
      'en', jsonb_build_object('title', 'Sales Partner Starter')
    ),
    now()
  )
  on conflict (offer_id) do update set
    product_key = excluded.product_key,
    category_id = excluded.category_id,
    title = excluded.title,
    description = excluded.description,
    features = excluded.features,
    amount = excluded.amount,
    currency = excluded.currency,
    billing_interval = excluded.billing_interval,
    stripe_price_id = excluded.stripe_price_id,
    publication_status = excluded.publication_status,
    purchasable = true,
    locales = excluded.locales,
    updated_at = now();

  insert into public.app_commerce_published_offers (
    offer_id, product_key, category_id, title, description,
    features, amount, currency, billing_interval, market_code,
    stripe_price_id, trial_days, publication_status, purchasable,
    locales, updated_at
  ) values
    ('sales_partner_commercial_business_month_nok', 'sales_partner_commercial', 'sales_growth',
     'Sales Partner Business', '50 active sellers. Monthly, ex VAT.', '[]'::jsonb,
     1499.00, 'NOK', 'month', 'DEFAULT', null, 0, 'draft', false,
     jsonb_build_object('no', jsonb_build_object('title', 'Sales Partner Business')), now()),
    ('sales_partner_commercial_professional_month_nok', 'sales_partner_commercial', 'sales_growth',
     'Sales Partner Professional', '100 active sellers. Monthly, ex VAT.', '[]'::jsonb,
     2499.00, 'NOK', 'month', 'DEFAULT', null, 0, 'draft', false,
     jsonb_build_object('no', jsonb_build_object('title', 'Sales Partner Professional')), now()),
    ('sales_partner_commercial_enterprise_month_nok', 'sales_partner_commercial', 'sales_growth',
     'Sales Partner Enterprise', '250 active sellers. Monthly, ex VAT.', '[]'::jsonb,
     4999.00, 'NOK', 'month', 'DEFAULT', null, 0, 'draft', false,
     jsonb_build_object('no', jsonb_build_object('title', 'Sales Partner Enterprise')), now())
  on conflict (offer_id) do update set
    amount = excluded.amount,
    title = excluded.title,
    description = excluded.description,
    purchasable = false,
    publication_status = 'draft',
    stripe_price_id = null,
    updated_at = now();
end $$;
