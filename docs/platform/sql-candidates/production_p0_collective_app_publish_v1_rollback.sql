-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- ROLLBACK for production_p0_collective_app_publish_v1.sql
-- Restores publish_app / publish_sale / master_active / published from snapshot.
-- Does NOT delete products, locales, prices, licenses, or customer data.

do $$
declare
  r record;
begin
  if to_regclass('public.aipify_p0_collective_app_publish_snapshot_v1') is null then
    raise exception 'collective_publish_snapshot_missing';
  end if;

  for r in select * from public.aipify_p0_collective_app_publish_snapshot_v1
  loop
    update public.csp_sales_products p
    set
      publish_app = r.publish_app,
      publish_sale = r.publish_sale,
      master_active = r.master_active,
      published = r.published,
      updated_at = now()
    where p.product_key = r.product_key;
  end loop;
end $$;

select 'PREPARED_ONLY_production_p0_collective_app_publish_v1_rollback' as rollback_status;
