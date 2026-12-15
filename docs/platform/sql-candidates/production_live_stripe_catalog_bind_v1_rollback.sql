-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- ROLLBACK / recovery for production_live_stripe_catalog_bind_v1.sql
-- APPLY_BLOCKED_UNTIL_OWNER_YES naming this rollback (or automatic with pack recovery)
--
-- Restores CSP provider_* / purchasable / amounts from snapshot taken by forward.
-- Removes Booking/Rental / other rows inserted by this bind that were absent from snapshot.
-- Does NOT delete customer subscriptions, invoices, licenses, or Stripe objects.
-- Does NOT drop the binding ledger (retained as audit); clears only if empty-safe.

do $$
declare
  r record;
begin
  if to_regclass('public.aipify_stripe_live_catalog_bind_snapshot_v1') is null then
    raise exception 'stripe_live_catalog_bind_snapshot_missing';
  end if;

  -- Restore snapshotted rows
  for r in select * from public.aipify_stripe_live_catalog_bind_snapshot_v1
  loop
    update public.csp_product_variant_prices p
    set
      provider = r.provider,
      provider_product_id = r.provider_product_id,
      provider_price_id = r.provider_price_id,
      purchasable = r.purchasable,
      active = r.active,
      amount_minor = r.amount_minor,
      amount_major = case when r.amount_minor is null then null else (r.amount_minor::numeric / 100) end,
      updated_at = now()
    where p.product_key = r.product_key
      and p.variant_key = r.variant_key
      and p.billing_interval = r.billing_interval
      and p.currency = r.currency;
  end loop;

  -- Remove price rows created by this bind that were not in snapshot
  delete from public.csp_product_variant_prices p
  where not exists (
    select 1 from public.aipify_stripe_live_catalog_bind_snapshot_v1 s
    where s.product_key = p.product_key
      and s.variant_key = p.variant_key
      and s.billing_interval = p.billing_interval
      and s.currency = p.currency
  )
  and exists (
    select 1 from public.aipify_stripe_live_price_catalog_bindings_v1 b
    where b.product_key = p.product_key
      and b.variant_key = p.variant_key
      and b.billing_interval = p.billing_interval
  );

  -- Optional: keep ledger for audit. Uncomment to clear:
  -- delete from public.aipify_stripe_live_price_catalog_bindings_v1;
end $$;
