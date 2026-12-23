-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Agent 1 coordination: assert_sales_partner_seller_capacity currently counts ALL
-- status=active memberships (including program_owner). APP V24 requires role=seller only.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip APP flags. Does NOT email.

begin;

create or replace function public.assert_sales_partner_seller_capacity(p_program_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_program public.sales_partner_programs%rowtype;
  v_license public.sales_partner_program_licenses%rowtype;
  v_active integer;
  v_max integer;
begin
  select * into v_program
  from public.sales_partner_programs
  where id = p_program_id
  for share;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'program_not_found');
  end if;

  if v_program.kind is distinct from 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'error', 'program_kind_mismatch');
  end if;

  if v_program.license_id is null then
    return jsonb_build_object('ok', false, 'error', 'license_missing');
  end if;

  select * into v_license
  from public.sales_partner_program_licenses
  where id = v_program.license_id
  for share;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'license_missing');
  end if;

  if v_license.owner_tenant_id is distinct from v_program.owner_tenant_id then
    return jsonb_build_object('ok', false, 'error', 'cross_tenant_forbidden');
  end if;

  if v_license.status in ('missing', 'expired', 'suspended') then
    return jsonb_build_object('ok', false, 'error', 'license_' || v_license.status);
  end if;

  if v_license.status = 'grace_period' then
    return jsonb_build_object('ok', false, 'error', 'license_paused_grace_blocks_activation');
  end if;

  if v_license.status is distinct from 'active' and v_license.status is distinct from 'internal_system' then
    return jsonb_build_object('ok', false, 'error', 'license_not_operational');
  end if;

  v_max := v_license.max_active_sellers;
  if v_max is null then
    return jsonb_build_object('ok', false, 'error', 'capacity_not_configured');
  end if;

  -- Seat capacity = active sellers only (owners/admins are not seats).
  select count(*)::integer into v_active
  from public.sales_partner_program_memberships
  where program_id = p_program_id
    and status = 'active'
    and role = 'seller';

  if v_active >= v_max then
    return jsonb_build_object(
      'ok', false,
      'error', 'capacity_exhausted',
      'active_seller_count', v_active,
      'max_active_sellers', v_max,
      'capacity_limit_reached', true,
      'notification_delivery_implemented', false
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'active_seller_count', v_active,
    'max_active_sellers', v_max,
    'seats_remaining', v_max - v_active
  );
end;
$function$;

commit;
