-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES (Production)
-- Token: YES_STAGING_DESIGN_PACK_SITE_EXPIRY_REVOKE_V1
-- Environment: Staging Core ONLY for verification — auedugihkduoaikfusqe
-- Companion: apply after admin_provision_design_pack_site_entitlement_v1.sql (+ grants)
--            OR after this file alone when the site table already exists.
-- Purpose: Add expires_at to site entitlements; provision with optional expiry;
--          keep revoke path; expire-status helper for isolated Staging proof.
-- Does NOT touch Website Kompis Public Chain. Zero customer Production grants.

begin;

alter table public.admin_commercial_site_entitlements
  add column if not exists expires_at timestamptz null;

-- Fix Core helper: tenant_modules uses tenant_id (not organization_id).
create or replace function public._design_pack_org_has_active_kompis_web(
  p_organization_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_ok boolean := false;
begin
  if p_organization_id is null then
    return false;
  end if;

  begin
    select exists (
      select 1
      from public.admin_commercial_product_entitlements e
      where e.organization_id = p_organization_id
        and e.product_key in ('kompis_web', 'website_kompis')
        and e.status = 'active'
    ) into v_ok;
    if v_ok then
      return true;
    end if;
  exception when undefined_table then
    v_ok := false;
  end;

  begin
    select exists (
      select 1
      from public.tenant_modules tm
      where tm.tenant_id = p_organization_id
        and tm.module_key in ('website_kompis', 'kompis_web')
        and tm.licensed is true
        and tm.enabled is true
        and (
          tm.expires_at is null
          or tm.expires_at > now()
        )
    ) into v_ok;
  exception when undefined_table then
    v_ok := false;
  when undefined_column then
    v_ok := false;
  end;

  return coalesce(v_ok, false);
end;
$function$;

revoke all on function public._design_pack_org_has_active_kompis_web(uuid)
  from public, anon, authenticated;

-- Drop prior provision signature if present, replace with expiry-aware signature.
drop function if exists public.admin_provision_design_pack_site_entitlement(
  uuid, uuid, text, text, text, text, boolean
);

create or replace function public.admin_provision_design_pack_site_entitlement(
  p_organization_id uuid,
  p_installation_id uuid,
  p_license_type text,
  p_source text,
  p_reason text,
  p_idempotency_key text,
  p_confirmation boolean,
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_source text := lower(trim(coalesce(p_source, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_existing public.admin_commercial_site_entitlements%rowtype;
  v_row public.admin_commercial_site_entitlements%rowtype;
  v_actor uuid := auth.uid();
  v_expires timestamptz := p_expires_at;
begin
  if coalesce(p_confirmation, false) is not true then
    raise exception 'confirmation_required';
  end if;

  if v_role = 'service_role' then
    null;
  elsif v_role = 'authenticated' and coalesce(public.is_platform_admin(), false) then
    null;
  else
    raise exception 'forbidden';
  end if;

  if p_organization_id is null or p_installation_id is null then
    raise exception 'organization_and_installation_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;
  if v_type not in ('admin_manual', 'one_time_paid', 'trial') then
    raise exception 'license_type_unsupported';
  end if;
  if v_source not in ('admin_manual', 'verified_payment') then
    raise exception 'source_unsupported';
  end if;
  if v_role = 'service_role' and v_source <> 'verified_payment' then
    raise exception 'service_role_requires_verified_payment_source';
  end if;
  if v_role = 'authenticated' and v_source <> 'admin_manual' then
    raise exception 'admin_path_requires_admin_manual_source';
  end if;
  if v_expires is not null and v_expires <= now() then
    raise exception 'expires_at_in_past';
  end if;

  if not public._design_pack_site_install_belongs_to_org(p_organization_id, p_installation_id) then
    raise exception 'install_not_authorized_for_organization';
  end if;

  if not public._design_pack_org_has_active_kompis_web(p_organization_id) then
    raise exception 'requires_active_kompis_web';
  end if;

  select * into v_existing
  from public.admin_commercial_site_entitlements
  where organization_id = p_organization_id
    and idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'entitlement_id', v_existing.id,
      'organization_id', v_existing.organization_id,
      'installation_id', v_existing.installation_id,
      'product_key', v_existing.product_key,
      'status', v_existing.status,
      'expires_at', v_existing.expires_at
    );
  end if;

  if exists (
    select 1 from public.admin_commercial_site_entitlements e
    where e.organization_id = p_organization_id
      and e.installation_id = p_installation_id
      and e.product_key = 'design_pack'
      and e.status = 'active'
  ) then
    return jsonb_build_object(
      'ok', false,
      'error', 'active_site_entitlement_exists',
      'message', 'Revoke existing Design Pack site entitlement before granting a new one'
    );
  end if;

  insert into public.admin_commercial_site_entitlements (
    organization_id,
    installation_id,
    product_key,
    license_type,
    source,
    status,
    reason,
    actor_user_id,
    idempotency_key,
    expires_at,
    metadata
  ) values (
    p_organization_id,
    p_installation_id,
    'design_pack',
    v_type,
    v_source,
    'active',
    v_reason,
    v_actor,
    v_key,
    v_expires,
    jsonb_build_object(
      'site_scope', 'per_installation',
      'transfer_policy', 'no_silent_transfer_on_domain_replace',
      'expires_at', v_expires
    )
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'entitlement_id', v_row.id,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'product_key', 'design_pack',
    'status', 'active',
    'expires_at', v_row.expires_at,
    'creates_revenue', false
  );
end;
$function$;

-- Mark expired active rows (idempotent maintenance; does not delete history)
create or replace function public.admin_expire_design_pack_site_entitlements()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_role text := coalesce(auth.role(), '');
  v_count int := 0;
begin
  if not (
    v_role = 'service_role'
    or (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false))
  ) then
    raise exception 'forbidden';
  end if;

  update public.admin_commercial_site_entitlements
  set status = 'expired',
      updated_at = now(),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('expired_at', now())
  where status = 'active'
    and expires_at is not null
    and expires_at <= now();

  get diagnostics v_count = row_count;
  return jsonb_build_object('ok', true, 'expired_count', v_count);
end;
$function$;

revoke all on function public.admin_provision_design_pack_site_entitlement(
  uuid, uuid, text, text, text, text, boolean, timestamptz
) from public, anon;
grant execute on function public.admin_provision_design_pack_site_entitlement(
  uuid, uuid, text, text, text, text, boolean, timestamptz
) to authenticated;

revoke all on function public.admin_expire_design_pack_site_entitlements()
  from public, anon;
grant execute on function public.admin_expire_design_pack_site_entitlements()
  to authenticated;

-- Ensure revoke + list still granted (idempotent)
do $do$
begin
  if to_regprocedure('public.admin_revoke_design_pack_site_entitlement(uuid,uuid,text,text,boolean)') is not null then
    revoke all on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean)
      from public, anon;
    grant execute on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean)
      to authenticated;
  end if;
  if to_regprocedure('public.list_design_pack_site_entitlements(uuid)') is not null then
    revoke all on function public.list_design_pack_site_entitlements(uuid) from public, anon;
    grant execute on function public.list_design_pack_site_entitlements(uuid) to authenticated;
  end if;
end;
$do$;

commit;
