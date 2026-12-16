-- PREPARED_ONLY — Production Core qbcqoixhrvhnuwphefvw ONLY
-- P0-1 Canonical register seed: ensure 11 product identities exist.
-- APPLY_BLOCKED_UNTIL_OWNER_YES naming this candidate + SHA256 in YES pack.
-- No deletes. Preserves aipify_voice and existing Stripe-bound identities
-- (kompis_web_extra_standard / kompis_web_extra_pro).
-- Does NOT open SALE. Does NOT set publish_app (collective publish is separate).
-- Does NOT create Stripe products/prices. Does NOT change amounts.
-- Media paths are set in production_p0_canonical_locale_content_v1.sql after foundation.

do $$
begin

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'kompis_web', 'AIP-KW', 0, 'NOK',
    true, true, false, false,
    'fixed', 'primary', 'kompis', '{}'::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'kompis_bedrift', 'AIP-KB', 0, 'NOK',
    true, true, false, false,
    'fixed', 'primary', 'kompis', '{}'::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'sales_partner_commercial', 'AIP-SP-COMM', 0, 'NOK',
    true, true, false, false,
    'fixed', 'sales_growth', 'sales_growth', '{}'::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'design_pack', 'AIP-DESIGN-PACK', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['kompis_web']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'aipify_booking', 'AIP-BOOKING', 0, 'NOK',
    true, true, false, false,
    'fixed', 'primary', 'booking', '{}'::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'aipify_rental', 'AIP-RENTAL', 0, 'NOK',
    true, true, false, false,
    'fixed', 'primary', 'rental', '{}'::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'aipify_storage', 'AIP-STORAGE', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['kompis_web','kompis_bedrift']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'faq_space_pack', 'AIP-FAQ-SPACE', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['kompis_web','kompis_bedrift']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'product_space_pack', 'AIP-PRODUCT-SPACE', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['sales_partner_commercial']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'kompis_web_extra_domain', 'AIP-WEB-EXTRA-DOMAIN', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['kompis_web']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  insert into public.csp_sales_products (
    product_key, sku, fixed_commission_amount, currency,
    published, master_active, publish_app, publish_sale,
    commission_model, product_type, category_id, depends_on_product_keys, updated_at
  ) values (
    'kompis_bedrift_extra_employee', 'AIP-KB-EX', 0, 'NOK',
    true, true, false, false,
    'fixed', 'addon', 'addons', array['kompis_bedrift']::text[], now()
  )
  on conflict (product_key) do update set
    master_active = true,
    sku = coalesce(nullif(public.csp_sales_products.sku, ''), excluded.sku),
    product_type = coalesce(nullif(public.csp_sales_products.product_type, ''), excluded.product_type),
    category_id = coalesce(nullif(public.csp_sales_products.category_id, ''), excluded.category_id),
    depends_on_product_keys = case
      when coalesce(array_length(public.csp_sales_products.depends_on_product_keys, 1), 0) = 0
      then excluded.depends_on_product_keys
      else public.csp_sales_products.depends_on_product_keys
    end,
    publish_app = public.csp_sales_products.publish_app,
    publish_sale = public.csp_sales_products.publish_sale,
    updated_at = now();

  update public.csp_sales_products
  set master_active = true, updated_at = now()
  where product_key = 'aipify_voice';

  if (
    select count(*) from public.csp_sales_products
    where product_key in (
      'kompis_web','kompis_bedrift','sales_partner_commercial','design_pack',
      'aipify_booking','aipify_rental','aipify_storage','faq_space_pack',
      'product_space_pack','kompis_web_extra_domain','kompis_bedrift_extra_employee'
    )
  ) < 11 then
    raise exception 'p0_register_seed_incomplete';
  end if;
end $$;

select 'PREPARED_ONLY_production_p0_canonical_register_seed_v1' as candidate_status;
