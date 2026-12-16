-- PREPARED_ONLY until YES_PRODUCTION_SPACE_PACK_LIVE_BIND — Production Core qbcqoixhrvhnuwphefvw ONLY
-- Bind existing LIVE FAQ / Product Space Pack Stripe price IDs to Core CSP variants.
--
-- Scope:
--   - faq_space_pack (2 prices) · product_space_pack (2 prices)
--   - Capacity: FAQ +3000 entries · Product +50 active main products
--   - Amounts minor: 14900, 149000, 19900, 199000 · currency NOK · tax exclusive
--   - No Stripe create/update/archive
--   - No customer charges
--   - purchasable=false · publish_sale unchanged (checkout stays closed)
--   - No existing customer license / entitlement mutation
--
-- Already APPLIED (do not re-apply):
--   production_live_stripe_catalog_bind_v1.sql (51)
--   production_p0_storage_stripe_bind_v1.sql (12 storage)

do $$
declare
  r record;
begin
  if not exists (
    select 1 from public.csp_sales_products where product_key = 'faq_space_pack'
  ) then
    raise exception 'faq_space_pack_product_missing_run_register_seed_first';
  end if;
  if not exists (
    select 1 from public.csp_sales_products where product_key = 'product_space_pack'
  ) then
    raise exception 'product_space_pack_product_missing_run_register_seed_first';
  end if;

  create table if not exists public.aipify_stripe_live_space_pack_bindings_v1 (
    manifest_key text primary key,
    product_key text not null,
    variant_key text not null,
    billing_interval text not null,
    currency text not null,
    amount_minor integer not null,
    provider_product_id text not null,
    provider_price_id text not null,
    capacity_units integer not null,
    capacity_unit text not null,
    bound_at timestamptz not null default now()
  );

  insert into public.aipify_stripe_live_space_pack_bindings_v1 (
    manifest_key, product_key, variant_key, billing_interval, currency,
    amount_minor, provider_product_id, provider_price_id, capacity_units, capacity_unit
  ) values
    (
      'faq_space_pack_month', 'faq_space_pack', 'plus_3000', 'month', 'NOK',
      14900, 'prod_VmJpe46s9atZrI', 'price_1UklBaJYPkrdM68VF1CsitOu',
      3000, 'faq_entries'
    ),
    (
      'faq_space_pack_year', 'faq_space_pack', 'plus_3000', 'year', 'NOK',
      149000, 'prod_VmJpe46s9atZrI', 'price_1UklDcJYPkrdM68VlhcuTnOc',
      3000, 'faq_entries'
    ),
    (
      'product_space_pack_month', 'product_space_pack', 'plus_50', 'month', 'NOK',
      19900, 'prod_VmJu0hOCmFeoUD', 'price_1UklGWJYPkrdM68VqcsM1NUt',
      50, 'active_main_products'
    ),
    (
      'product_space_pack_year', 'product_space_pack', 'plus_50', 'year', 'NOK',
      199000, 'prod_VmJu0hOCmFeoUD', 'price_1UklGyJYPkrdM68V65wuH8Fl',
      50, 'active_main_products'
    )
  on conflict (manifest_key) do update set
    product_key = excluded.product_key,
    variant_key = excluded.variant_key,
    billing_interval = excluded.billing_interval,
    currency = excluded.currency,
    amount_minor = excluded.amount_minor,
    provider_product_id = excluded.provider_product_id,
    provider_price_id = excluded.provider_price_id,
    capacity_units = excluded.capacity_units,
    capacity_unit = excluded.capacity_unit,
    bound_at = now();

  if (select count(*) from public.aipify_stripe_live_space_pack_bindings_v1) <> 4 then
    raise exception 'space_pack_bindings_incomplete';
  end if;

  -- Snapshot existing space-pack price rows for rollback (once)
  if to_regclass('public.aipify_stripe_live_space_pack_bind_snapshot_v1') is null then
    create table public.aipify_stripe_live_space_pack_bind_snapshot_v1 as
    select p.*
    from public.csp_product_variant_prices p
    where p.product_key in ('faq_space_pack', 'product_space_pack');
  end if;

  for r in
    select distinct product_key, variant_key, capacity_units, capacity_unit
    from public.aipify_stripe_live_space_pack_bindings_v1
  loop
    insert into public.csp_product_variants (
      product_key, variant_key, admin_name, customer_label,
      sort_order, active, recommended,
      quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
      features, updated_at
    ) values (
      r.product_key,
      r.variant_key,
      upper(r.variant_key),
      case
        when r.product_key = 'faq_space_pack' then ('+' || r.capacity_units::text || ' FAQ entries')
        else ('+' || r.capacity_units::text || ' active main products')
      end,
      1,
      true,
      true,
      r.capacity_units,
      r.capacity_unit,
      'unit_count',
      false,
      '[]'::jsonb,
      now()
    )
    on conflict (product_key, variant_key) do update set
      active = true,
      quota_value = excluded.quota_value,
      quota_unit = excluded.quota_unit,
      quota_kind = excluded.quota_kind,
      customer_label = excluded.customer_label,
      updated_at = now();
  end loop;

  for r in select * from public.aipify_stripe_live_space_pack_bindings_v1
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
      false,
      true,
      now()
    )
    on conflict (product_key, variant_key, billing_interval, currency) do update set
      amount_minor = excluded.amount_minor,
      amount_major = excluded.amount_major,
      vat_label = 'exclusive',
      provider = 'stripe',
      provider_product_id = excluded.provider_product_id,
      provider_price_id = excluded.provider_price_id,
      purchasable = false,
      active = true,
      updated_at = now();
  end loop;

  -- Keep products manageable; do not open SALE / checkout
  update public.csp_sales_products
  set master_active = true,
      publish_sale = public.csp_sales_products.publish_sale,
      publish_app = public.csp_sales_products.publish_app,
      updated_at = now()
  where product_key in ('faq_space_pack', 'product_space_pack');
end $$;

select 'PREPARED_ONLY_production_space_pack_stripe_live_bind_v1' as candidate_status;
