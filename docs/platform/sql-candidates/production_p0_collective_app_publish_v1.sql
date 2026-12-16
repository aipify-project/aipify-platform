-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- P0-4 Collective APP channel publish for all 11 product identities in ONE transaction.
-- APPLY_BLOCKED_UNTIL_OWNER_YES naming this candidate + SHA256 in YES pack.
--
-- Rules:
--   - publish_app = true for all 11 listed keys (collective; no single-row cutover)
--   - SALE: preserve existing publish_sale for kompis_web + kompis_bedrift only
--   - All other products: publish_sale forced false (manageable in Platform, not sale-open)
--   - purchasable remains fail-closed except already-open Sales Partner Starter month
--   - Requires approved locale rows for all 11 (77 approved locale rows)
--   - No deletes. No Stripe writes. No price amount changes.

do $$
declare
  v_app_keys text[] := array[
    'kompis_web',
    'kompis_bedrift',
    'sales_partner_commercial',
    'design_pack',
    'aipify_booking',
    'aipify_rental',
    'aipify_storage',
    'faq_space_pack',
    'product_space_pack',
    'kompis_web_extra_domain',
    'kompis_bedrift_extra_employee'
  ];
  v_sale_preserve text[] := array['kompis_web', 'kompis_bedrift'];
  v_missing int;
  v_locale_ok int;
begin
  -- Snapshot channel flags once for rollback
  if to_regclass('public.aipify_p0_collective_app_publish_snapshot_v1') is null then
    create table public.aipify_p0_collective_app_publish_snapshot_v1 as
    select product_key, publish_app, publish_sale, master_active, published
    from public.csp_sales_products
    where product_key = any (v_app_keys);
  end if;

  select count(*) into v_missing
  from unnest(v_app_keys) as k(product_key)
  where not exists (
    select 1 from public.csp_sales_products p where p.product_key = k.product_key
  );
  if v_missing > 0 then
    raise exception 'collective_publish_missing_products_%', v_missing;
  end if;

  select count(*) into v_locale_ok
  from public.csp_product_locale_copy c
  join public.csp_sales_products p on p.id = c.product_id
  where c.approved = true
    and p.product_key = any (v_app_keys);
  if v_locale_ok < 77 then
    raise exception 'collective_publish_requires_approved_locales_got_%', v_locale_ok;
  end if;

  -- Collective APP publish
  update public.csp_sales_products
  set
    master_active = true,
    published = true,
    publish_app = true,
    publish_sale = case
      when product_key = any (v_sale_preserve) then public.csp_sales_products.publish_sale
      else false
    end,
    updated_at = now()
  where product_key = any (v_app_keys);

  if (
    select count(*) from public.csp_sales_products
    where product_key = any (v_app_keys) and publish_app = true
  ) < 11 then
    raise exception 'collective_publish_app_incomplete';
  end if;

  -- Guard: non-sale products must not auto-open SALE
  if exists (
    select 1 from public.csp_sales_products
    where product_key = any (v_app_keys)
      and product_key <> all (v_sale_preserve)
      and publish_sale = true
  ) then
    raise exception 'collective_publish_unexpected_sale_open';
  end if;
end $$;

select 'PREPARED_ONLY_production_p0_collective_app_publish_v1' as candidate_status;
