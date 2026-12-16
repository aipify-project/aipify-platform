-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- P0-3 additive: bind existing LIVE Storage Stripe price IDs to Core variants.
-- APPLY_BLOCKED_UNTIL_OWNER_YES naming this candidate + SHA256 in YES pack.
--
-- Scope:
--   - aipify_storage only (12 prices from owner Storage Addendum V2 manifest)
--   - No new Stripe products/prices
--   - No Stripe API writes
--   - No amount changes vs owner-verified minor units
--   - purchasable remains false (checkout fail-closed)
--   - publish_sale stays false
--
-- Already APPLIED (do not re-apply): production_live_stripe_catalog_bind_v1.sql
--   (51 commercial/booking/rental/design/kompis binds)
--
-- Space packs (faq_space_pack / product_space_pack): stripePriceId is null in
-- owner manifest — register-only; no bind in this candidate.

do $$
declare
  r record;
begin
  if not exists (
    select 1 from public.csp_sales_products where product_key = 'aipify_storage'
  ) then
    raise exception 'aipify_storage_product_missing_run_register_seed_first';
  end if;

  create table if not exists public.aipify_stripe_live_storage_bindings_v1 (
    manifest_key text primary key,
    product_key text not null,
    variant_key text not null,
    billing_interval text not null,
    currency text not null,
    amount_minor integer not null,
    provider_price_id text not null,
    capacity_gb integer not null,
    bound_at timestamptz not null default now()
  );

  insert into public.aipify_stripe_live_storage_bindings_v1 (
    manifest_key, product_key, variant_key, billing_interval, currency,
    amount_minor, provider_price_id, capacity_gb
  ) values
    ('aipify_storage_5gb_month', 'aipify_storage', '5gb', 'month', 'NOK', 4900, 'price_1UlcOaJYPkrdM68VUIgD9KFV', 5),
    ('aipify_storage_5gb_year', 'aipify_storage', '5gb', 'year', 'NOK', 49000, 'price_1UlcPtJYPkrdM68VWBNBIZ6J', 5),
    ('aipify_storage_10gb_month', 'aipify_storage', '10gb', 'month', 'NOK', 8900, 'price_1UlcRdJYPkrdM68V7dP7PY3w', 10),
    ('aipify_storage_10gb_year', 'aipify_storage', '10gb', 'year', 'NOK', 89000, 'price_1UlcSXJYPkrdM68Vw1e3EG9v', 10),
    ('aipify_storage_25gb_month', 'aipify_storage', '25gb', 'month', 'NOK', 17900, 'price_1UlcUbJYPkrdM68VM9GOmDjC', 25),
    ('aipify_storage_25gb_year', 'aipify_storage', '25gb', 'year', 'NOK', 179000, 'price_1UlcVFJYPkrdM68VpXyRXqWU', 25),
    ('aipify_storage_50gb_month', 'aipify_storage', '50gb', 'month', 'NOK', 29900, 'price_1UlcXYJYPkrdM68VYQdJYuPd', 50),
    ('aipify_storage_50gb_year', 'aipify_storage', '50gb', 'year', 'NOK', 299000, 'price_1UlcYAJYPkrdM68VnWsLGT08', 50),
    ('aipify_storage_100gb_month', 'aipify_storage', '100gb', 'month', 'NOK', 49900, 'price_1Ulcb0JYPkrdM68Vw9DJjtgv', 100),
    ('aipify_storage_100gb_year', 'aipify_storage', '100gb', 'year', 'NOK', 499000, 'price_1UlcbpJYPkrdM68V9VWuIuMF', 100),
    ('aipify_storage_250gb_month', 'aipify_storage', '250gb', 'month', 'NOK', 99900, 'price_1UlceRJYPkrdM68VhVKH2wSG', 250),
    ('aipify_storage_250gb_year', 'aipify_storage', '250gb', 'year', 'NOK', 999000, 'price_1UlcfJJYPkrdM68VVFtG9HmO', 250)
  on conflict (manifest_key) do update set
    product_key = excluded.product_key,
    variant_key = excluded.variant_key,
    billing_interval = excluded.billing_interval,
    currency = excluded.currency,
    amount_minor = excluded.amount_minor,
    provider_price_id = excluded.provider_price_id,
    capacity_gb = excluded.capacity_gb,
    bound_at = now();

  if (select count(*) from public.aipify_stripe_live_storage_bindings_v1) < 12 then
    raise exception 'storage_bindings_incomplete';
  end if;

  -- Snapshot existing storage price rows for rollback (once)
  if to_regclass('public.aipify_stripe_live_storage_bind_snapshot_v1') is null then
    create table public.aipify_stripe_live_storage_bind_snapshot_v1 as
    select p.*
    from public.csp_product_variant_prices p
    where p.product_key = 'aipify_storage';
  end if;

  for r in
    select distinct variant_key, capacity_gb
    from public.aipify_stripe_live_storage_bindings_v1
  loop
    insert into public.csp_product_variants (
      product_key, variant_key, admin_name, customer_label,
      sort_order, active, recommended,
      quota_value, quota_unit, quota_kind, annual_renews_quota_monthly,
      features, updated_at
    ) values (
      'aipify_storage',
      r.variant_key,
      upper(r.variant_key),
      (r.capacity_gb::text || ' GB'),
      case r.variant_key
        when '5gb' then 1 when '10gb' then 2 when '25gb' then 3
        when '50gb' then 4 when '100gb' then 5 when '250gb' then 6
        else 99
      end,
      true,
      (r.variant_key = '25gb'),
      r.capacity_gb,
      'gigabytes',
      'unit_count',
      false,
      '[]'::jsonb,
      now()
    )
    on conflict (product_key, variant_key) do update set
      active = true,
      quota_value = excluded.quota_value,
      quota_unit = excluded.quota_unit,
      customer_label = excluded.customer_label,
      updated_at = now();
  end loop;

  for r in select * from public.aipify_stripe_live_storage_bindings_v1
  loop
    insert into public.csp_product_variant_prices (
      product_key, variant_key, billing_interval, currency,
      amount_minor, amount_major, vat_label,
      provider, provider_product_id, provider_price_id,
      purchasable, active, updated_at
    ) values (
      r.product_key, r.variant_key, r.billing_interval, r.currency,
      r.amount_minor, (r.amount_minor::numeric / 100), 'exclusive',
      'stripe', null, r.provider_price_id,
      false,
      true,
      now()
    )
    on conflict (product_key, variant_key, billing_interval, currency) do update set
      amount_minor = excluded.amount_minor,
      amount_major = excluded.amount_major,
      vat_label = 'exclusive',
      provider = 'stripe',
      provider_price_id = excluded.provider_price_id,
      purchasable = false,
      active = true,
      updated_at = now();
  end loop;

  -- Keep product manageable in Platform; do not open SALE
  update public.csp_sales_products
  set master_active = true,
      publish_sale = public.csp_sales_products.publish_sale,
      updated_at = now()
  where product_key = 'aipify_storage';
end $$;

select 'PREPARED_ONLY_production_p0_storage_stripe_bind_v1' as candidate_status;
