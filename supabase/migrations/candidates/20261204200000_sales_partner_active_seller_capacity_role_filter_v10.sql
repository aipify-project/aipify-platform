-- PREPARED_ONLY — do not apply without owner YES (Staging V10 pack).
-- Agent 4 V10 — Active seller capacity = role seller only (Agent 2 alignment).
--
-- PURPOSE
-- Program owners/admins must not consume active seller seats.
-- Align assert_sales_partner_seller_capacity + get_sales_partner_program_license_snapshot.
--
-- DEPENDENCIES
-- Existing LIVE assert_sales_partner_seller_capacity / get_sales_partner_program_license_snapshot
-- Does NOT reinstall Y1–Y9.
--
-- production=NO until separate Production YES.

create or replace function public.assert_sales_partner_seller_capacity(
  p_program_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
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

  -- V10: only role=seller consumes seats. Owners/admins excluded.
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
      'notification_delivery_implemented', false,
      'definition', 'role_seller_active_only'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'active_seller_count', v_active,
    'max_active_sellers', v_max,
    'seats_remaining', v_max - v_active,
    'definition', 'role_seller_active_only'
  );
end;
$$;

create or replace function public.get_sales_partner_program_license_snapshot(
  p_owner_tenant_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_program public.sales_partner_programs%rowtype;
  v_license public.sales_partner_program_licenses%rowtype;
  v_active integer := 0;
begin
  if p_owner_tenant_id is null then
    return jsonb_build_object('ok', false, 'error', 'tenant_required');
  end if;

  select * into v_program
  from public.sales_partner_programs
  where owner_tenant_id = p_owner_tenant_id
    and kind = 'tenant_commercial'
    and active = true
  order by created_at asc
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'program_not_found');
  end if;

  if v_program.license_id is null then
    return jsonb_build_object(
      'ok', true,
      'program_id', v_program.id,
      'owner_tenant_id', v_program.owner_tenant_id,
      'program_kind', v_program.kind,
      'status', 'missing',
      'source', 'none',
      'license_level_key', null,
      'max_active_sellers', null,
      'active_seller_count', 0,
      'expires_at', null,
      'definition', 'role_seller_active_only'
    );
  end if;

  select * into v_license
  from public.sales_partner_program_licenses
  where id = v_program.license_id;

  if not found or v_license.owner_tenant_id is distinct from p_owner_tenant_id then
    return jsonb_build_object('ok', false, 'error', 'license_missing');
  end if;

  -- V10: only role=seller consumes seats.
  select count(*)::integer into v_active
  from public.sales_partner_program_memberships
  where program_id = v_program.id
    and status = 'active'
    and role = 'seller';

  return jsonb_build_object(
    'ok', true,
    'program_id', v_program.id,
    'owner_tenant_id', v_program.owner_tenant_id,
    'program_kind', v_program.kind,
    'status', v_license.status,
    'source', v_license.source,
    'license_level_key', v_license.license_level_key,
    'max_active_sellers', v_license.max_active_sellers,
    'active_seller_count', v_active,
    'expires_at', v_license.expires_at,
    'definition', 'role_seller_active_only'
  );
end;
$$;

revoke all on function public.assert_sales_partner_seller_capacity(uuid) from public, anon, authenticated;
revoke all on function public.get_sales_partner_program_license_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.assert_sales_partner_seller_capacity(uuid) to service_role;

comment on function public.assert_sales_partner_seller_capacity(uuid) is
  'V10: active_seller_count counts role=seller status=active only — owners excluded.';

comment on function public.get_sales_partner_program_license_snapshot(uuid) is
  'V10: active_seller_count counts role=seller status=active only — owners excluded.';
