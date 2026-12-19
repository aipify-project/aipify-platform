-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Unpublish a published merchant product back to draft. Does not archive or delete history.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_merchant_products') is null then
    raise exception 'dependency_missing_sales_partner_merchant_products' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_merchant_resolve_tenant_commercial_program(uuid)') is null then
    raise exception 'dependency_missing__sp_merchant_resolve_tenant_commercial_program' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public.unpublish_sales_partner_merchant_product(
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

  select * into v_row
  from public.sales_partner_merchant_products p
  where p.id = p_product_id
    and p.owner_tenant_id = v_org
    and p.program_id = v_program
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'product_not_found', 'persisted', false);
  end if;

  if v_row.publication_status = 'archived' then
    return jsonb_build_object('ok', false, 'reason', 'product_archived', 'persisted', false);
  end if;

  if v_row.publication_status = 'draft' then
    return jsonb_build_object(
      'ok', true,
      'persisted', true,
      'idempotency_key', trim(p_idempotency_key),
      'product', jsonb_build_object('id', v_row.id, 'publication_status', v_row.publication_status)
    );
  end if;

  update public.sales_partner_merchant_products
  set publication_status = 'draft',
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'product', jsonb_build_object('id', v_row.id, 'publication_status', v_row.publication_status)
  );
end;
$function$;

revoke all on function public.unpublish_sales_partner_merchant_product(uuid, boolean, text)
  from public, anon;
grant execute on function public.unpublish_sales_partner_merchant_product(uuid, boolean, text)
  to authenticated;
grant execute on function public.unpublish_sales_partner_merchant_product(uuid, boolean, text)
  to service_role;

commit;
