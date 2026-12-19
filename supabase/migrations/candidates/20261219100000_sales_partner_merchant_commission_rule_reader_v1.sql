-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Read the latest merchant commission rule for the signed-in company program.
-- Does not write rules, products, memberships, or email.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_merchant_commission_rules') is null then
    raise exception 'dependency_missing_sales_partner_merchant_commission_rules' using errcode = 'P0001';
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

create or replace function public.get_sales_partner_merchant_commission_rule(
  p_program_key text default 'tenant_commercial'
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
  v_row public.sales_partner_merchant_commission_rules%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key', 'persisted', false);
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);
  v_program := public._sp_merchant_resolve_tenant_commercial_program(v_org);

  select * into v_row
  from public.sales_partner_merchant_commission_rules r
  where r.owner_tenant_id = v_org
    and r.program_id = v_program
  order by r.effective_from desc, r.created_at desc
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'found', false,
      'persisted', false,
      'owner_tenant_id', v_org,
      'program_id', v_program,
      'rule', null
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'persisted', true,
    'owner_tenant_id', v_org,
    'program_id', v_program,
    'rule', jsonb_build_object(
      'id', v_row.id,
      'mode', v_row.mode,
      'fixed_amount_minor', v_row.fixed_amount_minor,
      'currency', v_row.currency,
      'percent_basis_points', v_row.percent_basis_points,
      'approval_delay_days', v_row.approval_delay_days,
      'effective_from', v_row.effective_from
    )
  );
end;
$function$;

revoke all on function public.get_sales_partner_merchant_commission_rule(text) from public, anon;
grant execute on function public.get_sales_partner_merchant_commission_rule(text) to authenticated;
grant execute on function public.get_sales_partner_merchant_commission_rule(text) to service_role;

commit;
