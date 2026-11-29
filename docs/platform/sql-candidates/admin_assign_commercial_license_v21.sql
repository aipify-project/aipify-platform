-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_AGENT1_V21_ADMIN_ASSIGN_COMMERCIAL_LICENSE_FN
-- Environment: Production Core qbcqoixhrvhnuwphefvw (function only — no tenant grant until separate YES)
--
-- PURPOSE
-- Security-definer RPC for Platform admins to assign a manual/admin commercial
-- Sales Partner license for authorized internal testing — DISTINCT from paid_subscription.
-- Does NOT create Stripe customers, invoices, payment_events, commissions, or revenue.
-- Does NOT convert an existing paid_subscription license into manual.
-- Actual tenant grant requires a second YES with exact org/product/capacity/dates.
--
-- EFFECTS
-- 1) Function public.admin_assign_sales_partner_commercial_license(...)
-- 2) Calls ensure_sales_partner_commercial_module_projection after successful grant
-- No tenant rows written by applying this candidate alone (CREATE OR REPLACE FUNCTION only).
--
-- PREFLIGHT
--   select to_regprocedure(
--     'public.admin_assign_sales_partner_commercial_license(uuid,text,text,integer,timestamptz,text)'
--   ) is null as fn_absent;

create or replace function public.admin_assign_sales_partner_commercial_license(
  p_owner_tenant_id uuid,
  p_license_level_key text,
  p_reason text,
  p_max_active_sellers integer default null,
  p_expires_at timestamptz default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_level text := lower(trim(coalesce(p_license_level_key, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_license public.sales_partner_program_licenses%rowtype;
  v_existing_paid int;
  v_existing_admin int;
  v_program_id uuid;
  v_seats integer;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;
  if p_owner_tenant_id is null then
    raise exception 'owner_tenant_required';
  end if;
  if v_level = '' or v_level !~ '^[a-z][a-z0-9_]{0,63}$' then
    raise exception 'invalid_license_level_key';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;

  -- Never overwrite an operational paid_subscription commercial license.
  select count(*) into v_existing_paid
  from public.sales_partner_program_licenses l
  join public.sales_partner_programs p on p.license_id = l.id
  where l.owner_tenant_id = p_owner_tenant_id
    and p.kind = 'tenant_commercial'
    and p.active is true
    and l.status in ('active', 'grace_period')
    and l.source = 'paid_subscription';
  if v_existing_paid > 0 then
    return jsonb_build_object(
      'ok', false,
      'error', 'paid_subscription_exists',
      'message', 'Refusing admin grant over an active paid commercial license'
    );
  end if;

  -- Idempotency: same owner + level + admin_manual + active.
  select count(*) into v_existing_admin
  from public.sales_partner_program_licenses l
  where l.owner_tenant_id = p_owner_tenant_id
    and l.source = 'admin_manual'
    and l.license_level_key = v_level
    and l.status in ('active', 'grace_period');
  if v_existing_admin > 0 then
    select * into v_license
    from public.sales_partner_program_licenses l
    where l.owner_tenant_id = p_owner_tenant_id
      and l.source = 'admin_manual'
      and l.license_level_key = v_level
      and l.status in ('active', 'grace_period')
    order by l.created_at desc
    limit 1;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'license_id', v_license.id,
      'source', 'admin_manual',
      'idempotency_key', v_key
    );
  end if;

  select max_active_sellers into v_seats
  from public.sales_partner_license_levels
  where license_level_key = v_level and active is true;
  v_seats := coalesce(p_max_active_sellers, v_seats);
  if v_seats is null or v_seats < 1 then
    raise exception 'capacity_required';
  end if;

  insert into public.sales_partner_program_licenses (
    owner_tenant_id, license_level_key, status, source, max_active_sellers, expires_at, created_at, updated_at
  ) values (
    p_owner_tenant_id, v_level, 'active', 'admin_manual', v_seats, p_expires_at, now(), now()
  )
  returning * into v_license;

  select id into v_program_id
  from public.sales_partner_programs
  where owner_tenant_id = p_owner_tenant_id
    and kind = 'tenant_commercial'
    and program_key = 'tenant_sales_partner_program'
  limit 1;

  if v_program_id is null then
    insert into public.sales_partner_programs (
      owner_tenant_id, kind, program_key, active, license_id, created_at
    ) values (
      p_owner_tenant_id,
      'tenant_commercial',
      'tenant_sales_partner_program',
      true,
      v_license.id,
      now()
    );
  else
    update public.sales_partner_programs
    set active = true, license_id = v_license.id
    where id = v_program_id;
  end if;

  perform public.ensure_sales_partner_commercial_module_projection(p_owner_tenant_id);

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'license_id', v_license.id,
    'source', 'admin_manual',
    'reason', v_reason,
    'max_active_sellers', v_seats
  );
end;
$$;

revoke all on function public.admin_assign_sales_partner_commercial_license(uuid, text, text, integer, timestamptz, text) from public;
grant execute on function public.admin_assign_sales_partner_commercial_license(uuid, text, text, integer, timestamptz, text) to service_role;

select 'PREPARED_ONLY_admin_assign_commercial_license_v21' as candidate_status;
