-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe (Production excluded until Staging green)
-- Companion grants: admin_provision_design_pack_site_entitlement_grants_v1.sql
--
-- PURPOSE
--   Site-scoped Design Pack entitlement plane separate from org-level
--   admin_commercial_product_entitlements (which MUST keep design_pack out of product_chk).
--   Authoritative license key = installation_id (website/install). website_id optional metadata.
--
-- CONTRACT
--   product_key = design_pack · capability = kompis_design_studio
--   Requires active Kompis Web (website_kompis / kompis_web) on the owning tenant
--   One active entitlement per (organization_id, installation_id, product_key)
--   Domain/install replacement does NOT silently transfer — revoke old; grant new explicitly
--   Org-level admin_provision_commercial_entitlement remains fail-closed (design_pack_site_scope_required)
--
-- NON-EFFECTS
--   Does NOT add design_pack to admin_commercial_product_entitlements.product_chk
--   Does NOT create Stripe artifacts · does NOT send email · does NOT flip purchase CTA
--   Does NOT mutate Website Kompis Public Chain
--
-- DEPENDS ON
--   public.organizations · public.installations (customer_id / company_id)
--   public.is_platform_admin() · optional tenant_modules / admin_commercial_product_entitlements
--   Appearance per-site candidate MAY apply before or after this writer (independent)
--
-- SECURITY
--   security definer · search_path=public · revoke all from public/anon/authenticated
--   Platform admin path: authenticated + is_platform_admin()
--   Payment fulfill path: service_role only (verified payment caller)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES → YES_STAGING_DESIGN_PACK_SITE_SCOPED_ENTITLEMENT_WRITER_V1
-- ROLLBACK
--   DROP FUNCTION public.admin_provision_design_pack_site_entitlement(uuid,uuid,text,text,text,text,boolean);
--   DROP FUNCTION public.admin_revoke_design_pack_site_entitlement(uuid,uuid,text,text,boolean);
--   DROP FUNCTION public.list_design_pack_site_entitlements(uuid);
--   DROP TABLE public.admin_commercial_site_entitlements;

begin;

create table if not exists public.admin_commercial_site_entitlements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  installation_id uuid not null references public.installations (id),
  product_key text not null
    check (product_key = 'design_pack'),
  license_type text not null
    check (license_type in ('admin_manual', 'one_time_paid', 'trial')),
  source text not null
    check (source in ('admin_manual', 'verified_payment')),
  status text not null default 'active'
    check (status in ('active', 'revoked', 'expired')),
  website_id uuid null,
  reason text not null,
  actor_user_id uuid null,
  payment_event_id uuid null,
  idempotency_key text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz null,
  revoke_reason text null
);

create unique index if not exists admin_commercial_site_entitlements_active_uidx
  on public.admin_commercial_site_entitlements (organization_id, installation_id, product_key)
  where status = 'active';

create unique index if not exists admin_commercial_site_entitlements_idem_uidx
  on public.admin_commercial_site_entitlements (organization_id, idempotency_key)
  where idempotency_key is not null;

create index if not exists admin_commercial_site_entitlements_install_idx
  on public.admin_commercial_site_entitlements (installation_id);

alter table public.admin_commercial_site_entitlements enable row level security;
revoke all on table public.admin_commercial_site_entitlements from public, anon, authenticated;

create or replace function public._design_pack_site_install_belongs_to_org(
  p_organization_id uuid,
  p_installation_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ok boolean := false;
begin
  if p_organization_id is null or p_installation_id is null then
    return false;
  end if;

  -- Primary: installations.customer_id matches organization_id (APP context pattern).
  select exists (
    select 1
    from public.installations i
    where i.id = p_installation_id
      and i.customer_id = p_organization_id
      and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
      and i.revoked_at is null
  ) into v_ok;

  if v_ok then
    return true;
  end if;

  -- Fallback: company_id match when organizations expose company linkage via customers.
  select exists (
    select 1
    from public.installations i
    join public.customers c on c.id = i.customer_id
    where i.id = p_installation_id
      and c.organization_id = p_organization_id
      and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
      and i.revoked_at is null
  ) into v_ok;

  return coalesce(v_ok, false);
exception when undefined_column then
  return false;
when others then
  return false;
end;
$$;

create or replace function public._design_pack_org_has_active_kompis_web(
  p_organization_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ok boolean := false;
begin
  if p_organization_id is null then
    return false;
  end if;

  -- Prefer admin commercial product entitlements when present.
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

  -- Fallback tenant_modules plane (module_key website_kompis).
  begin
    select exists (
      select 1
      from public.tenant_modules tm
      where tm.organization_id = p_organization_id
        and tm.module_key in ('website_kompis', 'kompis_web')
        and coalesce(tm.status, tm.enabled::text, 'enabled') in ('enabled', 'active', 'true')
    ) into v_ok;
  exception when undefined_table then
    v_ok := false;
  when undefined_column then
    begin
      select exists (
        select 1
        from public.tenant_modules tm
        where tm.organization_id = p_organization_id
          and tm.module_key in ('website_kompis', 'kompis_web')
          and tm.enabled is true
      ) into v_ok;
    exception when others then
      v_ok := false;
    end;
  end;

  return coalesce(v_ok, false);
end;
$$;

create or replace function public.admin_provision_design_pack_site_entitlement(
  p_organization_id uuid,
  p_installation_id uuid,
  p_license_type text,
  p_source text,
  p_reason text,
  p_idempotency_key text,
  p_confirmation boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_source text := lower(trim(coalesce(p_source, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_existing public.admin_commercial_site_entitlements%rowtype;
  v_row public.admin_commercial_site_entitlements%rowtype;
  v_actor uuid := auth.uid();
begin
  if coalesce(p_confirmation, false) is not true then
    raise exception 'confirmation_required';
  end if;

  if v_role = 'service_role' then
    -- verified payment fulfill path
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
      'status', v_existing.status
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
    jsonb_build_object(
      'site_scope', 'per_installation',
      'transfer_policy', 'no_silent_transfer_on_domain_replace'
    )
  )
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'entitlement_id', v_row.id,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'product_key', v_row.product_key,
    'status', v_row.status,
    'entitledInstallIds', jsonb_build_array(v_row.installation_id)
  );
exception
  when unique_violation then
    raise exception 'active_design_pack_already_exists_for_installation';
end;
$$;

create or replace function public.admin_revoke_design_pack_site_entitlement(
  p_organization_id uuid,
  p_installation_id uuid,
  p_reason text,
  p_idempotency_key text,
  p_confirmation boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_reason text := trim(coalesce(p_reason, ''));
  v_row public.admin_commercial_site_entitlements%rowtype;
begin
  if coalesce(p_confirmation, false) is not true then
    raise exception 'confirmation_required';
  end if;
  if not (
    (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false))
    or v_role = 'service_role'
  ) then
    raise exception 'forbidden';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;

  update public.admin_commercial_site_entitlements
  set status = 'revoked',
      revoked_at = now(),
      revoke_reason = v_reason,
      updated_at = now(),
      metadata = metadata || jsonb_build_object(
        'revoke_idempotency_key', nullif(trim(coalesce(p_idempotency_key, '')), '')
      )
  where organization_id = p_organization_id
    and installation_id = p_installation_id
    and product_key = 'design_pack'
    and status = 'active'
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found_or_already_revoked');
  end if;

  return jsonb_build_object(
    'ok', true,
    'entitlement_id', v_row.id,
    'status', v_row.status,
    'installation_id', v_row.installation_id
  );
end;
$$;

create or replace function public.list_design_pack_site_entitlements(
  p_organization_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_ids jsonb;
begin
  if not (
    (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false))
    or v_role = 'authenticated'
  ) then
    raise exception 'forbidden';
  end if;

  -- Customer APP may list own org via get_app_organization_context match.
  if v_role = 'authenticated' and not coalesce(public.is_platform_admin(), false) then
    if (public.get_app_organization_context()->>'organization_id')::uuid is distinct from p_organization_id then
      raise exception 'forbidden';
    end if;
  end if;

  select coalesce(jsonb_agg(e.installation_id order by e.created_at), '[]'::jsonb)
  into v_ids
  from public.admin_commercial_site_entitlements e
  where e.organization_id = p_organization_id
    and e.product_key = 'design_pack'
    and e.status = 'active';

  return jsonb_build_object(
    'ok', true,
    'organization_id', p_organization_id,
    'product_key', 'design_pack',
    'entitledInstallIds', v_ids
  );
end;
$$;

revoke all on function public._design_pack_site_install_belongs_to_org(uuid, uuid) from public, anon, authenticated;
revoke all on function public._design_pack_org_has_active_kompis_web(uuid) from public, anon, authenticated;
revoke all on function public.admin_provision_design_pack_site_entitlement(uuid, uuid, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_revoke_design_pack_site_entitlement(uuid, uuid, text, text, boolean) from public, anon, authenticated;
revoke all on function public.list_design_pack_site_entitlements(uuid) from public, anon, authenticated;

commit;
