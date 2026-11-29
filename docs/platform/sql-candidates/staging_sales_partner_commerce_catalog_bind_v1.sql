-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 — Sales Partner commerce product/variants + Starter Stripe TEST bind
--
-- PREREQS (same YES batch, apply order):
--   1) staging_presence_tenant_auth_shim_v1.sql
--   2) app_commerce_published_catalog_v1.sql
--   3) staging_sales_partner_license_levels_catalog_v1.sql
--   4) csp_product_variants_billing_v1 already on Staging (20261128064705)
--   5) Stripe TEST Starter bound by owner 2026-11-29:
--      product prod_ViTvt43tRKdImX
--      price   price_1Uh2xcJYPkrdM68VKKc4Y2hJ (499 NOK/month excl. VAT)
--
-- STABLE IDS
--   product_key   = sales_partner_commercial
--   variant_key   = starter | business | professional | enterprise | custom
--                   (= license_level_key)
--   offer_id      = sales_partner_commercial_<variant>_month_nok
--   V6 test offer = sales_partner_commercial_starter_month_nok (499 NOK)
--
-- RULES
--   - Amounts from owner-approved Core catalog (ex VAT / exclusive).
--   - Only Starter is purchasable in this Staging bind (Sandbox test).
--   - business/professional/enterprise: Core price rows exist; purchasable=false
--     until their Stripe TEST/LIVE prices are bound in a later YES.
--   - custom: no amount, no stripe_price_id, purchasable=false (no auto checkout).
--   - Monthly only; no binding period metadata in Core prices.
--
-- NON-EFFECTS: No Production. No LIVE Stripe. No payment. No manual license.

do $$
declare
  v_starter_price_id text := trim('price_1Uh2xcJYPkrdM68VKKc4Y2hJ');
  v_starter_product_id text := trim('prod_ViTvt43tRKdImX');
  r record;
begin
  if v_starter_price_id is null
     or v_starter_price_id = ''
     or v_starter_price_id not like 'price_%' then
    raise exception 'stripe_test_price_id_starter_required_before_apply';
  end if;
  if v_starter_price_id is distinct from 'price_1Uh2xcJYPkrdM68VKKc4Y2hJ' then
    raise exception 'stripe_starter_price_id_mismatch_owner_binding';
  end if;
  if v_starter_product_id is distinct from 'prod_ViTvt43tRKdImX' then
    raise exception 'stripe_starter_product_id_mismatch_owner_binding';
  end if;

  if to_regclass('public.app_commerce_published_offers') is null then
    raise exception 'app_commerce_published_offers_missing';
  end if;
  if to_regclass('public.csp_product_variants') is null then
    raise exception 'csp_product_variants_missing';
  end if;
  if not exists (
    select 1 from public.sales_partner_license_levels where license_level_key = 'starter'
      and price_amount_major = 499.00 and max_active_sellers = 10 and currency = 'NOK'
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

  -- Variants mirror license levels; quota = max_active_sellers.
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

  -- Priced tiers (Core amounts). Only starter purchasable + Stripe-bound in this YES.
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
    provider_price_id = coalesce(excluded.provider_price_id, public.csp_product_variant_prices.provider_price_id),
    purchasable = excluded.purchasable,
    active = excluded.active,
    updated_at = now();

  -- custom: explicit non-checkout row (no amount / no stripe)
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

  -- APP published offers: only Starter purchasable for V6 Sandbox.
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

  -- Draft/non-purchasable offers for higher tiers (visible catalog prep; no checkout).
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

  -- custom: intentionally NO app_commerce offer — no automatic checkout until
  -- Platform configures capacity + price via upsert_sales_partner_license_level
  -- and a later Stripe bind YES sets purchasable.
end $$;
