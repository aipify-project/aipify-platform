-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- ROLLBACK for production_space_pack_stripe_live_bind_v1.sql
-- Restores snapshotted faq_space_pack / product_space_pack price rows.
-- Removes price rows created by this bind that were absent from snapshot.
-- Does NOT delete customer data, licenses, Stripe objects, or the binding ledger.

do $$
declare
  r record;
begin
  if to_regclass('public.aipify_stripe_live_space_pack_bind_snapshot_v1') is null then
    raise exception 'space_pack_bind_snapshot_missing';
  end if;

  for r in select * from public.aipify_stripe_live_space_pack_bind_snapshot_v1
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

  delete from public.csp_product_variant_prices p
  where p.product_key in ('faq_space_pack', 'product_space_pack')
    and not exists (
      select 1 from public.aipify_stripe_live_space_pack_bind_snapshot_v1 s
      where s.product_key = p.product_key
        and s.variant_key = p.variant_key
        and s.billing_interval = p.billing_interval
        and s.currency = p.currency
    );
end $$;

select 'PREPARED_ONLY_production_space_pack_stripe_live_bind_v1_rollback' as rollback_status;
