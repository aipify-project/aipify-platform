-- CANDIDATE ONLY — SQL_APPLY=NO until exact owner Staging YES.
-- Hotfix for Item B writers: plpgsql-safe commission snapshot compare (B apply failed on Staging).
-- Replaces full writer set from 20261205071000 with corrected upsert body.
-- Depends: Item A schema already applied on Staging auedugihkduoaikfusqe.
-- Staging only. PRODUCTION_SQL=NO. ECONOMIC_ACTIVATION=NO.
-- Supersedes failed apply of 20261205071000 on Staging (no functions created).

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
end
$preflight$;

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

create or replace function public.upsert_sales_partner_merchant_product(
  p_program_key text,
  p_product_id uuid,
  p_product_name text,
  p_reference_price_minor bigint,
  p_currency text,
  p_mode text,
  p_fixed_amount_minor bigint,
  p_percent_basis_points integer,
  p_earning_trigger text,
  p_sales_page_url text,
  p_short_description text,
  p_image_url text,
  p_approval_delay_days integer,
  p_manual_approval_required boolean,
  p_is_subscription_product boolean,
  p_exclude_from_general_fallback boolean,
  p_provider_namespace text,
  p_external_product_id text,
  p_external_variant_id text,
  p_source_connection_id text,
  p_source_provider_id text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_key text;
  v_program uuid;
  v_mode text;
  v_trigger text;
  v_name text;
  v_currency text;
  v_row public.sales_partner_merchant_products%rowtype;
  v_existing public.sales_partner_merchant_products%rowtype;
  v_incoming_fixed bigint;
  v_incoming_percent integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_name := left(trim(coalesce(p_product_name, '')), 200);
  if v_name = '' then
    return jsonb_build_object('ok', false, 'reason', 'product_name_required', 'persisted', false);
  end if;

  v_mode := lower(trim(coalesce(p_mode, '')));
  if v_mode not in ('fixed', 'percent') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_mode', 'persisted', false);
  end if;

  v_trigger := lower(trim(coalesce(p_earning_trigger, 'first_confirmed_payment')));
  if v_trigger not in ('first_confirmed_payment', 'second_distinct_paid_period', 'every_qualifying_payment') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_earning_trigger', 'persisted', false);
  end if;

  v_currency := upper(left(trim(coalesce(p_currency, '')), 3));
  if char_length(v_currency) <> 3 then
    return jsonb_build_object('ok', false, 'reason', 'currency_required', 'persisted', false);
  end if;

  -- Draft path: commission may be unset (null). Publish is a separate RPC.
  if v_mode = 'fixed' and p_fixed_amount_minor is not null and p_fixed_amount_minor < 0 then
    return jsonb_build_object('ok', false, 'reason', 'fixed_amount_invalid', 'persisted', false);
  end if;
  if v_mode = 'percent' and p_percent_basis_points is not null
     and (p_percent_basis_points < 0 or p_percent_basis_points > 10000) then
    return jsonb_build_object('ok', false, 'reason', 'percent_out_of_bounds', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  if p_product_id is not null then
    select * into v_existing
    from public.sales_partner_merchant_products p
    where p.id = p_product_id
      and p.owner_tenant_id = v_org
      and p.program_id = v_program
    for update;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'product_not_found', 'persisted', false);
    end if;
    if v_existing.publication_status = 'published' then
      -- Preserve approved commission snapshot: reject silent overwrite via draft upsert.
      v_incoming_fixed := case when v_mode = 'fixed' then p_fixed_amount_minor else null end;
      v_incoming_percent := case when v_mode = 'percent' then p_percent_basis_points else null end;
      if v_existing.mode is distinct from v_mode
         or v_existing.fixed_amount_minor is distinct from v_incoming_fixed
         or v_existing.percent_basis_points is distinct from v_incoming_percent
         or v_existing.currency is distinct from v_currency then
        return jsonb_build_object(
          'ok', false,
          'reason', 'commission_snapshot_locked',
          'persisted', false,
          'product_id', v_existing.id
        );
      end if;
    end if;

    update public.sales_partner_merchant_products
    set product_name = v_name,
        reference_price_minor = p_reference_price_minor,
        currency = v_currency,
        mode = v_mode,
        fixed_amount_minor = case when v_mode = 'fixed' then p_fixed_amount_minor else null end,
        percent_basis_points = case when v_mode = 'percent' then p_percent_basis_points else null end,
        earning_trigger = v_trigger,
        sales_page_url = nullif(trim(coalesce(p_sales_page_url, '')), ''),
        short_description = nullif(trim(coalesce(p_short_description, '')), ''),
        image_url = nullif(trim(coalesce(p_image_url, '')), ''),
        approval_delay_days = p_approval_delay_days,
        manual_approval_required = coalesce(p_manual_approval_required, true),
        is_subscription_product = coalesce(p_is_subscription_product, false),
        exclude_from_general_fallback = coalesce(p_exclude_from_general_fallback, false),
        source_connection_id = coalesce(nullif(trim(coalesce(p_source_connection_id, '')), ''), source_connection_id),
        source_provider_id = coalesce(nullif(trim(coalesce(p_source_provider_id, '')), ''), source_provider_id),
        updated_at = now()
    where id = v_existing.id
    returning * into v_row;
  else
    insert into public.sales_partner_merchant_products (
      program_id, owner_tenant_id, product_name, reference_price_minor, currency,
      mode, fixed_amount_minor, percent_basis_points, earning_trigger,
      sales_page_url, short_description, image_url, approval_delay_days,
      manual_approval_required, is_subscription_product, exclude_from_general_fallback,
      publication_status, source_connection_id, source_provider_id
    ) values (
      v_program, v_org, v_name, p_reference_price_minor, v_currency,
      v_mode,
      case when v_mode = 'fixed' then p_fixed_amount_minor else null end,
      case when v_mode = 'percent' then p_percent_basis_points else null end,
      v_trigger,
      nullif(trim(coalesce(p_sales_page_url, '')), ''),
      nullif(trim(coalesce(p_short_description, '')), ''),
      nullif(trim(coalesce(p_image_url, '')), ''),
      p_approval_delay_days,
      coalesce(p_manual_approval_required, true),
      coalesce(p_is_subscription_product, false),
      coalesce(p_exclude_from_general_fallback, false),
      'draft',
      nullif(trim(coalesce(p_source_connection_id, '')), ''),
      nullif(trim(coalesce(p_source_provider_id, '')), '')
    )
    returning * into v_row;
  end if;

  if nullif(trim(coalesce(p_provider_namespace, '')), '') is not null
     and (nullif(trim(coalesce(p_external_product_id, '')), '') is not null
          or nullif(trim(coalesce(p_external_variant_id, '')), '') is not null) then
    delete from public.sales_partner_merchant_product_mappings m
    where m.product_id = v_row.id
      and m.owner_tenant_id = v_org
      and m.program_id = v_program;
    insert into public.sales_partner_merchant_product_mappings (
      product_id, program_id, owner_tenant_id, provider_namespace,
      external_product_id, external_variant_id
    ) values (
      v_row.id, v_program, v_org, lower(trim(p_provider_namespace)),
      nullif(trim(coalesce(p_external_product_id, '')), ''),
      nullif(trim(coalesce(p_external_variant_id, '')), '')
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'auto_published', false,
    'product', jsonb_build_object(
      'id', v_row.id,
      'publication_status', v_row.publication_status,
      'product_name', v_row.product_name
    )
  );
end;
$function$;

create or replace function public.publish_sales_partner_merchant_product(
  p_product_id uuid,
  p_confirmation boolean,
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
  v_issues text[] := array[]::text[];
  v_version integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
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

  if nullif(trim(v_row.product_name), '') is null then v_issues := array_append(v_issues, 'product_name_required'); end if;
  if nullif(trim(coalesce(v_row.short_description, '')), '') is null then v_issues := array_append(v_issues, 'description_required'); end if;
  if nullif(trim(coalesce(v_row.image_url, '')), '') is null then v_issues := array_append(v_issues, 'image_required'); end if;
  if v_row.reference_price_minor is null or v_row.reference_price_minor <= 0 then v_issues := array_append(v_issues, 'price_required'); end if;
  if char_length(v_row.currency) <> 3 then v_issues := array_append(v_issues, 'currency_required'); end if;
  if nullif(trim(coalesce(v_row.sales_page_url, '')), '') is null or v_row.sales_page_url !~* '^https://' then
    v_issues := array_append(v_issues, 'sales_link_required');
  end if;
  if v_row.mode = 'fixed' and (v_row.fixed_amount_minor is null or v_row.fixed_amount_minor <= 0) then
    v_issues := array_append(v_issues, 'commission_amount_unset');
  end if;
  if v_row.mode = 'percent' and (v_row.percent_basis_points is null or v_row.percent_basis_points <= 0) then
    v_issues := array_append(v_issues, 'commission_percent_unset');
  end if;

  if cardinality(v_issues) > 0 then
    return jsonb_build_object(
      'ok', false,
      'reason', 'publish_gate_failed',
      'issues', to_jsonb(v_issues),
      'persisted', false
    );
  end if;

  update public.sales_partner_merchant_products
  set publication_status = 'published',
      archived_at = null,
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  select coalesce(max(version_no), 0) + 1 into v_version
  from public.sales_partner_merchant_product_rule_versions
  where product_id = v_row.id;

  insert into public.sales_partner_merchant_product_rule_versions (
    product_id, program_id, owner_tenant_id, version_no, rule_snapshot
  ) values (
    v_row.id, v_program, v_org, v_version,
    jsonb_build_object(
      'mode', v_row.mode,
      'fixed_amount_minor', v_row.fixed_amount_minor,
      'percent_basis_points', v_row.percent_basis_points,
      'currency', v_row.currency,
      'earning_trigger', v_row.earning_trigger,
      'approved_at', now(),
      'approved_by', auth.uid()
    )
  );

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'product', jsonb_build_object(
      'id', v_row.id,
      'publication_status', v_row.publication_status,
      'rule_version', v_version
    )
  );
end;
$function$;

create or replace function public.archive_sales_partner_merchant_product(
  p_product_id uuid,
  p_confirmation boolean,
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
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required', 'persisted', false);
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  update public.sales_partner_merchant_products
  set publication_status = 'archived',
      archived_at = now(),
      updated_at = now()
  where id = p_product_id
    and owner_tenant_id = v_org
    and program_id = v_program
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'product_not_found', 'persisted', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'product', jsonb_build_object('id', v_row.id, 'publication_status', v_row.publication_status)
  );
end;
$function$;

revoke all on function public.list_sales_partner_merchant_products(text, boolean)
  from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_merchant_product(
  text, uuid, text, bigint, text, text, bigint, integer, text, text, text, text, integer, boolean, boolean, boolean, text, text, text, text, text, text
) from public, anon, authenticated;
revoke all on function public.publish_sales_partner_merchant_product(uuid, boolean, text)
  from public, anon, authenticated;
revoke all on function public.archive_sales_partner_merchant_product(uuid, boolean, text)
  from public, anon, authenticated;

grant execute on function public.list_sales_partner_merchant_products(text, boolean) to authenticated;
grant execute on function public.upsert_sales_partner_merchant_product(
  text, uuid, text, bigint, text, text, bigint, integer, text, text, text, text, integer, boolean, boolean, boolean, text, text, text, text, text, text
) to authenticated;
grant execute on function public.publish_sales_partner_merchant_product(uuid, boolean, text) to authenticated;
grant execute on function public.archive_sales_partner_merchant_product(uuid, boolean, text) to authenticated;

grant execute on function public.list_sales_partner_merchant_products(text, boolean) to service_role;
grant execute on function public.upsert_sales_partner_merchant_product(
  text, uuid, text, bigint, text, text, bigint, integer, text, text, text, text, integer, boolean, boolean, boolean, text, text, text, text, text, text
) to service_role;
grant execute on function public.publish_sales_partner_merchant_product(uuid, boolean, text) to service_role;
grant execute on function public.archive_sales_partner_merchant_product(uuid, boolean, text) to service_role;

commit;
