-- CANDIDATE ONLY — SQL_APPLY=NO until exact owner Staging YES.
-- Additive variants_json on sales_partner_merchant_products + setter RPC + list field.
-- Does not change commission snapshot semantics or frozen payout math.
-- Staging first: auedugihkduoaikfusqe. PRODUCTION_SQL=NO until separate YES.
-- Token ask: YES_SP_MERCHANT_PRODUCT_VARIANTS_JSON_STAGING

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_merchant_products') is null then
    raise exception 'dependency_missing_sales_partner_merchant_products' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public.list_sales_partner_merchant_products(text, boolean)') is null then
    raise exception 'dependency_missing_list_sales_partner_merchant_products' using errcode = 'P0001';
  end if;
end
$preflight$;

alter table public.sales_partner_merchant_products
  add column if not exists variants_json jsonb not null default '{"options":[],"variants":[]}'::jsonb;

comment on column public.sales_partner_merchant_products.variants_json is
  'Merchant product option dimensions + explicit sellable variants. Combinations are never auto-expanded by Core.';

create or replace function public.list_sales_partner_merchant_products(
  p_program_key text default 'tenant_commercial',
  p_published_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'product_name', p.product_name,
        'reference_price_minor', p.reference_price_minor,
        'currency', p.currency,
        'mode', p.mode,
        'fixed_amount_minor', p.fixed_amount_minor,
        'percent_basis_points', p.percent_basis_points,
        'earning_trigger', p.earning_trigger,
        'sales_page_url', p.sales_page_url,
        'short_description', p.short_description,
        'image_url', p.image_url,
        'publication_status', p.publication_status,
        'source_provider_id', p.source_provider_id,
        'variants_json', coalesce(p.variants_json, '{"options":[],"variants":[]}'::jsonb),
        'updated_at', p.updated_at,
        'mapping', (
          select jsonb_build_object(
            'provider_namespace', m.provider_namespace,
            'external_product_id', m.external_product_id,
            'external_variant_id', m.external_variant_id
          )
          from public.sales_partner_merchant_product_mappings m
          where m.product_id = p.id
          order by m.created_at desc
          limit 1
        )
      ) order by p.updated_at desc)
      from public.sales_partner_merchant_products p
      where p.owner_tenant_id = v_org
        and p.program_id = v_program
        and (p_published_only is not true or p.publication_status = 'published')
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.set_sales_partner_merchant_product_variants(
  p_product_id uuid,
  p_variants_json jsonb,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_program uuid;
  v_row public.sales_partner_merchant_products%rowtype;
  v_payload jsonb;
  v_options jsonb;
  v_variants jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;
  if p_product_id is null then
    return jsonb_build_object('ok', false, 'reason', 'product_id_required', 'persisted', false);
  end if;

  v_payload := coalesce(p_variants_json, '{"options":[],"variants":[]}'::jsonb);
  if jsonb_typeof(v_payload) <> 'object' then
    return jsonb_build_object('ok', false, 'reason', 'variants_json_invalid', 'persisted', false);
  end if;

  v_options := coalesce(v_payload->'options', '[]'::jsonb);
  v_variants := coalesce(v_payload->'variants', '[]'::jsonb);
  if jsonb_typeof(v_options) <> 'array' or jsonb_typeof(v_variants) <> 'array' then
    return jsonb_build_object('ok', false, 'reason', 'variants_json_shape_invalid', 'persisted', false);
  end if;
  if jsonb_array_length(v_options) > 20 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_options', 'persisted', false);
  end if;
  if jsonb_array_length(v_variants) > 500 then
    return jsonb_build_object('ok', false, 'reason', 'too_many_variants', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_merchant_products p
  where p.id = p_product_id
    and p.owner_tenant_id = v_org
    and p.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'product_not_found', 'persisted', false);
  end if;

  update public.sales_partner_merchant_products
  set variants_json = jsonb_build_object(
        'options', v_options,
        'variants', v_variants
      ),
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'product_id', v_row.id,
    'variants_json', v_row.variants_json
  );
end;
$function$;

revoke all on function public.list_sales_partner_merchant_products(text, boolean)
  from public, anon, authenticated;
revoke all on function public.set_sales_partner_merchant_product_variants(uuid, jsonb, text)
  from public, anon, authenticated;

grant execute on function public.list_sales_partner_merchant_products(text, boolean) to authenticated;
grant execute on function public.set_sales_partner_merchant_product_variants(uuid, jsonb, text) to authenticated;
grant execute on function public.list_sales_partner_merchant_products(text, boolean) to service_role;
grant execute on function public.set_sales_partner_merchant_product_variants(uuid, jsonb, text) to service_role;

commit;
