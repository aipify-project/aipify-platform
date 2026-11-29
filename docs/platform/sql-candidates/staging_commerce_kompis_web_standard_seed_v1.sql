-- PREPARED_ONLY — Staging auedugihkduoaikfusqe ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- AIPIFY Stripe V6 — APP commerce catalog seed (Kompis Web Standard)
--
-- SUPERSEDED_AS_V6_SALES_PARTNER_TEST_TARGET (2026-11-29)
--   Owner correction: Sales Partner is the priority test target, NOT Kompis Web
--   Standard 599 NOK. Do NOT apply this file for AIPIFY_STRIPE_V6_SALES_PARTNER
--   TEST_TARGET_CORRECTION. See staging_sales_partner_license_level_seed_v1.sql.
--
-- PREREQS (same YES batch, apply order):
--   1) staging_presence_tenant_auth_shim_v1.sql
--   2) app_commerce_published_catalog_v1.sql
--   3) csp_product_variants_billing_v1.sql already applied (ledger 20261128064705)
--   4) Owner creates Stripe TEST product/price (see YES package) and replaces
--      the sentinel below BEFORE apply.
--
-- AMOUNTS
--   From owner-decided WEBSITE_KOMPIS_PLAN_CATALOG (2026-10-13) — standard monthly
--   599 NOK / 59900 minor. Not invented in this seed. Annual 5990 NOK optional bind.
--
-- STABLE KEYS (not UUID-dependent)
--   product_key  = kompis_web
--   variant_key  = kompis_web_standard
--   offer_id     = kompis_web_standard_month_nok
--
-- STRIPE SENTINEL — replace with real sk_test-mode price_… before apply:
--   __AIPIFY_STRIPE_TEST_PRICE_ID_MONTH__
--
-- NON-EFFECTS
--   No Production writes. No LIVE Stripe. No purchase CTA. No license seat activation.
--   Does not call is_platform_admin upsert RPCs (direct inserts as migration role).
--
-- ROLLBACK
--   delete from public.app_commerce_published_offers where offer_id = 'kompis_web_standard_month_nok';
--   delete from public.csp_product_variant_prices
--     where product_key='kompis_web' and variant_key='kompis_web_standard';
--   delete from public.csp_product_variants
--     where product_key='kompis_web' and variant_key='kompis_web_standard';

do $$
declare
  v_price_id text := trim('__AIPIFY_STRIPE_TEST_PRICE_ID_MONTH__');
begin
  if v_price_id is null
     or v_price_id = ''
     or v_price_id = '__AIPIFY_STRIPE_TEST_PRICE_ID_MONTH__'
     or v_price_id not like 'price_%' then
    raise exception 'stripe_test_price_id_required_before_apply';
  end if;

  if to_regclass('public.app_commerce_published_offers') is null then
    raise exception 'app_commerce_published_offers_missing';
  end if;

  if not exists (
    select 1 from public.csp_sales_products where product_key = 'kompis_web'
  ) then
    raise exception 'kompis_web_product_missing';
  end if;

  -- APP channel visibility for storefront merge (SALE already publish_sale=true).
  update public.csp_sales_products
  set publish_app = true,
      updated_at = now()
  where product_key = 'kompis_web'
    and coalesce(publish_app, false) = false;

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label,
    sort_order, active, recommended,
    quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
    features, updated_at
  ) values (
    'kompis_web', 'kompis_web_standard', 'standard', '2500',
    1, true, true,
    2500, 'answers', 'monthly_renewing', true,
    '[]'::jsonb, now()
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
    annual_renews_quota_monthly = excluded.annual_renews_quota_monthly,
    updated_at = now();

  insert into public.csp_product_variant_prices (
    product_key, variant_key, billing_interval, currency,
    amount_minor, amount_major, vat_label,
    provider, provider_product_id, provider_price_id,
    purchasable, active, updated_at
  ) values (
    'kompis_web', 'kompis_web_standard', 'month', 'NOK',
    59900, 599.00, 'exclusive',
    'stripe', null, v_price_id,
    true, true, now()
  )
  on conflict (product_key, variant_key, billing_interval, currency) do update set
    amount_minor = excluded.amount_minor,
    amount_major = excluded.amount_major,
    vat_label = excluded.vat_label,
    provider = excluded.provider,
    provider_price_id = excluded.provider_price_id,
    purchasable = excluded.purchasable,
    active = excluded.active,
    updated_at = now();

  insert into public.app_commerce_published_offers (
    offer_id, product_key, category_id, title, description,
    features, amount, currency, billing_interval, market_code,
    stripe_price_id, trial_days, publication_status, purchasable,
    locales, updated_at
  ) values (
    'kompis_web_standard_month_nok',
    'kompis_web',
    'kompis',
    'Kompis Web Standard',
    'Website answers from approved content — Standard (2500 answers / month).',
    '[]'::jsonb,
    599.00,
    'NOK',
    'month',
    'DEFAULT',
    v_price_id,
    0,
    'published',
    true,
    jsonb_build_object(
      'no', jsonb_build_object('title', 'Kompis Web Standard'),
      'en', jsonb_build_object('title', 'Buddy Web Standard')
    ),
    now()
  )
  on conflict (offer_id) do update set
    product_key = excluded.product_key,
    category_id = excluded.category_id,
    title = excluded.title,
    description = excluded.description,
    amount = excluded.amount,
    currency = excluded.currency,
    billing_interval = excluded.billing_interval,
    stripe_price_id = excluded.stripe_price_id,
    publication_status = excluded.publication_status,
    purchasable = excluded.purchasable,
    locales = excluded.locales,
    updated_at = now();
end;
$$;
