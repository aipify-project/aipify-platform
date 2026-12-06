-- Staging auedugihkduoaikfusqe ONLY — YES_DESIGN_PACK_STRIPE_BIND 2026-12-06
-- AIPIFY Design Pack — CSP product/variant + Stripe TEST one_time price bind
--
-- Stripe TEST (Sandbox acct_1Tqd36JYPkrdM68V) — owner-verified ABSENT then create:
--   product  prod_VlEKycNRwvXKH8
--   price    price_1UjhsbJYPkrdM68V7BfyVRmm
--            49900 NOK · one_time · tax_behavior=exclusive
--            metadata.product_key=design_pack
--            metadata.license_scope=per_website_installation
--            metadata.depends_on=kompis_web
--
-- STABLE IDS
--   product_key   = design_pack
--   variant_key   = standard
--   billing       = one_time / NOK / exclusive / 49900 minor
--
-- RULES
--   - Bind Stripe TEST ids into Core CSP price row.
--   - purchasable=false until YES_DESIGN_PACK_CHECKOUT_LIVE (CTA remains closed).
--   - publish_app=true so Product Center / APP channel can list (info_only).
--   - publish_sale=false — no sale plane activation this YES.
--   - Preserve Sales Partner Starter bind unchanged.
--   - Do NOT touch app_commerce_published_offers (billing_interval check is month|year only).
--
-- NON-EFFECTS: No Production. No LIVE Stripe. No payment. No checkout gate.
--              No Design Pack entitlement SQL replay. No SP Starter mutation.

do $$
declare
  v_price_id text := trim('price_1UjhsbJYPkrdM68V7BfyVRmm');
  v_product_id text := trim('prod_VlEKycNRwvXKH8');
  v_sp_price text;
  v_sp_product text;
begin
  if v_price_id is distinct from 'price_1UjhsbJYPkrdM68V7BfyVRmm' then
    raise exception 'stripe_design_pack_price_id_mismatch_owner_binding';
  end if;
  if v_product_id is distinct from 'prod_VlEKycNRwvXKH8' then
    raise exception 'stripe_design_pack_product_id_mismatch_owner_binding';
  end if;
  if v_price_id not like 'price_%' or v_product_id not like 'prod_%' then
    raise exception 'stripe_design_pack_ids_malformed';
  end if;

  if to_regclass('public.csp_sales_products') is null then
    raise exception 'csp_sales_products_missing';
  end if;
  if to_regclass('public.csp_product_variants') is null then
    raise exception 'csp_product_variants_missing';
  end if;
  if to_regclass('public.csp_product_variant_prices') is null then
    raise exception 'csp_product_variant_prices_missing';
  end if;

  -- Preserve Sales Partner Starter proof before write.
  select provider_price_id, provider_product_id
    into v_sp_price, v_sp_product
  from public.csp_product_variant_prices
  where product_key = 'sales_partner_commercial'
    and variant_key = 'starter'
    and billing_interval = 'month'
    and currency = 'NOK';

  if v_sp_price is distinct from 'price_1Uh2xcJYPkrdM68VKKc4Y2hJ'
     or v_sp_product is distinct from 'prod_ViTvt43tRKdImX' then
    raise exception 'sales_partner_starter_bind_must_remain_unchanged_before_design_pack_bind';
  end if;

  if not exists (
    select 1 from public.csp_sales_products where product_key = 'kompis_web' and master_active = true
  ) then
    raise exception 'kompis_web_dependency_product_missing_or_inactive';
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
    'design_pack',
    'AIP-DESIGN-PACK',
    0,
    'NOK',
    true,
    true,
    true,
    false,
    'fixed',
    'addon',
    'addons',
    array['kompis_web']::text[],
    now()
  )
  on conflict (product_key) do update set
    sku = excluded.sku,
    master_active = true,
    publish_app = true,
    publish_sale = false,
    product_type = 'addon',
    category_id = 'addons',
    depends_on_product_keys = array['kompis_web']::text[],
    currency = 'NOK',
    updated_at = now();

  insert into public.csp_product_variants (
    product_key, variant_key, admin_name, customer_label,
    sort_order, active, recommended,
    quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
    features, updated_at
  ) values (
    'design_pack',
    'standard',
    'Standard',
    'Aipify Design Pack',
    1,
    true,
    true,
    1,
    'website_installation',
    'unit_count',
    false,
    jsonb_build_array(
      'Premium visitor themes',
      'One-time purchase',
      'Licensed per website installation',
      'Requires active Kompis Web',
      'Prices exclusive of VAT'
    ),
    now()
  )
  on conflict (product_key, variant_key) do update set
    admin_name = excluded.admin_name,
    customer_label = excluded.customer_label,
    sort_order = excluded.sort_order,
    active = true,
    recommended = true,
    quota_value = excluded.quota_value,
    quota_unit = excluded.quota_unit,
    quota_kind = excluded.quota_kind,
    features = excluded.features,
    updated_at = now();

  insert into public.csp_product_variant_prices (
    product_key, variant_key, billing_interval, currency,
    amount_minor, amount_major, vat_label,
    provider, provider_product_id, provider_price_id,
    purchasable, active, updated_at
  ) values (
    'design_pack',
    'standard',
    'one_time',
    'NOK',
    49900,
    499.00,
    'exclusive',
    'stripe',
    v_product_id,
    v_price_id,
    false,
    true,
    now()
  )
  on conflict (product_key, variant_key, billing_interval, currency) do update set
    amount_minor = 49900,
    amount_major = 499.00,
    vat_label = 'exclusive',
    provider = 'stripe',
    provider_product_id = excluded.provider_product_id,
    provider_price_id = excluded.provider_price_id,
    purchasable = false,
    active = true,
    updated_at = now();

  -- Post-write: SP Starter must still match sealed TEST bind.
  select provider_price_id, provider_product_id
    into v_sp_price, v_sp_product
  from public.csp_product_variant_prices
  where product_key = 'sales_partner_commercial'
    and variant_key = 'starter'
    and billing_interval = 'month'
    and currency = 'NOK';

  if v_sp_price is distinct from 'price_1Uh2xcJYPkrdM68VKKc4Y2hJ'
     or v_sp_product is distinct from 'prod_ViTvt43tRKdImX' then
    raise exception 'sales_partner_starter_bind_mutated_by_design_pack_bind';
  end if;
end $$;
