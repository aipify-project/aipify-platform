-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_ADMIN_PROVISION_COMMERCIAL_ENTITLEMENT_V25_SECURE_DESIGN_FAILCLOSED_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw
-- Supersedes for Staging apply intent:
--   docs/platform/sql-candidates/admin_provision_commercial_entitlement_v25_secure.sql
--   SHA256 5177545250039a4ac4f7be26ca9e909bd6ef3a4c4ea1ce0291c870a922c9e4dc — DO NOT APPLY on Staging
-- HOLD reason: callable path accepts product_key=design_pack and provisions org-level
-- tenant_modules/commercial_addon plane without website_id / active Web / site-scope gate.
-- Instruction-not-to-call is not access control. V2 fails closed server-side for Design Pack
-- until Agent 2 site-scoped contract exists.
--
-- Supported (unchanged): sales_partner_commercial; kompis_web/website_kompis extra_site_capacity;
--   kompis_web / website_kompis / kompis_bedrift product entitlement (non-Design).
-- Forbidden: design_pack at every entrypoint (dispatcher + product writer + module key).
--
create table if not exists public.admin_commercial_product_entitlements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  product_key text not null,
  license_type text not null,
  source text not null default 'admin_manual'
    check (source = 'admin_manual'),
  capacity integer,
  expires_at timestamptz,
  lifetime boolean not null default false,
  status text not null default 'active'
    check (status in ('active', 'revoked', 'expired')),
  reason text not null,
  actor_user_id uuid,
  idempotency_key text,
  module_key text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_commercial_product_entitlements_lifetime_expiry_chk
    check (not (lifetime and expires_at is not null)),
  constraint admin_commercial_product_entitlements_product_chk
    check (
      product_key in (
        'kompis_web', 'website_kompis', 'kompis_bedrift'
      )
    ),
  constraint admin_commercial_product_entitlements_license_type_chk
    check (
      license_type in (
        'subscription', 'lifetime', 'trial', 'admin_manual'
      )
    )
);

create unique index if not exists admin_commercial_product_entitlements_idem_uidx
  on public.admin_commercial_product_entitlements (organization_id, idempotency_key)
  where idempotency_key is not null;

create unique index if not exists admin_commercial_product_entitlements_active_product_uidx
  on public.admin_commercial_product_entitlements (organization_id, product_key)
  where status = 'active';

alter table public.admin_commercial_product_entitlements enable row level security;
revoke all on public.admin_commercial_product_entitlements from public, anon, authenticated;

-- Dispatcher-only audit (writers do not insert here)
create table if not exists public.admin_commercial_provision_audit (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  product_key text not null,
  license_type text not null,
  capacity integer,
  expires_at timestamptz,
  lifetime boolean not null default false,
  reason text not null,
  actor_user_id uuid,
  idempotency_key text,
  plane text not null,
  rpc_name text,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists admin_commercial_provision_audit_idem_uidx
  on public.admin_commercial_provision_audit (organization_id, idempotency_key)
  where idempotency_key is not null;

alter table public.admin_commercial_provision_audit enable row level security;
revoke all on public.admin_commercial_provision_audit from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) Product key → module_key map (Agent 2 Core keys)
-- ---------------------------------------------------------------------------
create or replace function public._admin_commercial_module_key(p_product_key text)
returns text
language sql
immutable
as $$
  select case lower(trim(coalesce(p_product_key, '')))
    when 'kompis_web' then 'website_kompis'
    when 'website_kompis' then 'website_kompis'
    when 'kompis_bedrift' then 'kompis_bedrift'
    -- design_pack intentionally unmapped (fail closed in writers)
    else null
  end;
$$;

revoke all on function public._admin_commercial_module_key(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) Writer: real product entitlement (no dispatcher audit insert)
-- ---------------------------------------------------------------------------
create or replace function public.admin_provision_product_entitlement(
  p_organization_id uuid,
  p_product_key text,
  p_license_type text,
  p_capacity integer,
  p_expires_at timestamptz,
  p_lifetime boolean,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_module text;
  v_lifetime boolean := coalesce(p_lifetime, false);
  v_expires timestamptz := p_expires_at;
  v_existing public.admin_commercial_product_entitlements%rowtype;
  v_paid_block int;
  v_row public.admin_commercial_product_entitlements%rowtype;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;

  -- DESIGN PACK FAIL-CLOSED: org-level Design Pack provisioning is blocked until
  -- Agent 2 site-scoped contract (website_id / installation_id + active Web).
  if v_product = 'design_pack' then
    raise exception 'design_pack_site_scope_required';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;

  v_module := public._admin_commercial_module_key(v_product);
  if v_module is null then
    raise exception 'product_unsupported';
  end if;
  if v_type not in ('subscription', 'lifetime', 'trial', 'admin_manual') then
    raise exception 'license_type_unsupported';
  end if;
  if v_lifetime then
    v_expires := null;
    if v_type <> 'lifetime' and v_type <> 'admin_manual' then
      v_type := 'lifetime';
    end if;
  elsif v_expires is not null and v_expires <= now() then
    raise exception 'expires_at_in_past';
  end if;
  if v_lifetime and p_expires_at is not null then
    raise exception 'lifetime_and_expiry_conflict';
  end if;

  -- Idempotency on entitlement ledger (writer-owned; dispatcher must not duplicate).
  select * into v_existing
  from public.admin_commercial_product_entitlements
  where organization_id = p_organization_id and idempotency_key = v_key;
  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'entitlement_id', v_existing.id,
      'product_key', v_existing.product_key,
      'module_key', v_existing.module_key,
      'status', v_existing.status
    );
  end if;

  -- Refuse overwrite of paid / lifetime commercial projection on tenant_modules.
  if to_regclass('public.tenant_modules') is not null then
    select count(*) into v_paid_block
    from public.tenant_modules tm
    where tm.tenant_id = p_organization_id
      and tm.module_key = v_module
      and tm.licensed is true
      and tm.enabled is true
      and coalesce(tm.metadata->>'source', '') in ('paid_subscription', 'stripe', 'checkout')
      and (
        coalesce(tm.metadata->>'lifetime', 'false') = 'true'
        or tm.expires_at is null
        or tm.expires_at > now()
      );
    if v_paid_block > 0 then
      return jsonb_build_object(
        'ok', false,
        'error', 'paid_entitlement_exists',
        'message', 'Refusing admin grant over an active paid product entitlement',
        'module_key', v_module
      );
    end if;
  end if;

  -- One active entitlement per product — refuse silent replace.
  if exists (
    select 1 from public.admin_commercial_product_entitlements e
    where e.organization_id = p_organization_id
      and e.product_key = v_product
      and e.status = 'active'
  ) then
    return jsonb_build_object(
      'ok', false,
      'error', 'active_admin_entitlement_exists',
      'message', 'Revoke existing admin entitlement before granting a new one'
    );
  end if;

  insert into public.admin_commercial_product_entitlements (
    organization_id, product_key, license_type, source, capacity, expires_at, lifetime,
    status, reason, actor_user_id, idempotency_key, module_key, metadata
  ) values (
    p_organization_id, v_product, v_type, 'admin_manual', p_capacity, v_expires, v_lifetime,
    'active', v_reason, auth.uid(), v_key, v_module,
    jsonb_build_object(
      'source', 'admin_manual',
      'creates_revenue', false,
      'capacity', p_capacity,
      'lifetime', v_lifetime
    )
  )
  returning * into v_row;

  -- Project real entitlement onto tenant_modules (licensed + enabled + expiry).
  if to_regclass('public.tenant_modules') is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'tenant_modules_unavailable',
      'entitlement_id', v_row.id
    );
  end if;

  -- Re-check paid source immediately before projection (concurrency).
  if exists (
    select 1 from public.tenant_modules tm
    where tm.tenant_id = p_organization_id
      and tm.module_key = v_module
      and tm.licensed is true
      and coalesce(tm.metadata->>'source', '') in ('paid_subscription', 'stripe', 'checkout')
  ) then
    update public.admin_commercial_product_entitlements
    set status = 'revoked', updated_at = now(),
        metadata = metadata || jsonb_build_object('revoke_reason', 'paid_entitlement_race')
    where id = v_row.id;
    return jsonb_build_object(
      'ok', false,
      'error', 'paid_entitlement_exists',
      'message', 'Paid entitlement won race — admin grant rolled back'
    );
  end if;

  insert into public.tenant_modules (
    tenant_id, module_key, enabled, licensed, status, activated_at, expires_at, metadata, updated_at
  ) values (
    p_organization_id,
    v_module,
    true,
    true,
    'enabled',
    now(),
    case when v_lifetime then null else v_expires end,
    jsonb_build_object(
      'source', 'admin_manual',
      'entitlement_id', v_row.id,
      'product_key', v_product,
      'license_type', v_type,
      'capacity', p_capacity,
      'lifetime', v_lifetime,
      'creates_revenue', false
    ),
    now()
  )
  on conflict (tenant_id, module_key) do update
    set enabled = true,
        licensed = true,
        status = 'enabled',
        activated_at = coalesce(public.tenant_modules.activated_at, now()),
        expires_at = excluded.expires_at,
        metadata = coalesce(public.tenant_modules.metadata, '{}'::jsonb) || excluded.metadata,
        updated_at = now()
  where coalesce(public.tenant_modules.metadata->>'source', '')
        not in ('paid_subscription', 'stripe', 'checkout');

  if not exists (
    select 1 from public.tenant_modules tm
    where tm.tenant_id = p_organization_id
      and tm.module_key = v_module
      and tm.licensed is true
      and coalesce(tm.metadata->>'entitlement_id', '') = v_row.id::text
  ) then
    update public.admin_commercial_product_entitlements
    set status = 'revoked', updated_at = now(),
        metadata = metadata || jsonb_build_object('revoke_reason', 'projection_blocked')
    where id = v_row.id;
    return jsonb_build_object(
      'ok', false,
      'error', 'projection_blocked',
      'message', 'tenant_modules projection blocked — possibly paid source'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'entitlement_id', v_row.id,
    'product_key', v_product,
    'module_key', v_module,
    'licensed', true,
    'expires_at', v_expires,
    'lifetime', v_lifetime,
    'capacity', p_capacity,
    'creates_revenue', false
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Revocation
-- ---------------------------------------------------------------------------
create or replace function public.admin_revoke_commercial_product_entitlement(
  p_organization_id uuid,
  p_product_key text,
  p_reason text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_module text;
  v_row public.admin_commercial_product_entitlements%rowtype;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;

  -- DESIGN PACK FAIL-CLOSED: org-level Design Pack provisioning is blocked until
  -- Agent 2 site-scoped contract (website_id / installation_id + active Web).
  if v_product = 'design_pack' then
    raise exception 'design_pack_site_scope_required';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;

  v_module := public._admin_commercial_module_key(v_product);
  if v_module is null then
    raise exception 'product_unsupported';
  end if;

  select * into v_row
  from public.admin_commercial_product_entitlements
  where organization_id = p_organization_id
    and product_key = v_product
    and status = 'active'
  order by created_at desc
  limit 1
  for update;

  if v_row.id is null then
    return jsonb_build_object('ok', false, 'error', 'active_entitlement_not_found');
  end if;

  update public.admin_commercial_product_entitlements
  set status = 'revoked',
      updated_at = now(),
      metadata = metadata || jsonb_build_object(
        'revoked_reason', v_reason,
        'revoke_idempotency_key', v_key,
        'revoked_at', now()
      )
  where id = v_row.id;

  if to_regclass('public.tenant_modules') is not null then
    update public.tenant_modules
    set enabled = false,
        licensed = false,
        status = 'disabled',
        updated_at = now(),
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
          'revoked_by', 'admin_revoke_commercial_product_entitlement',
          'revoked_reason', v_reason
        )
    where tenant_id = p_organization_id
      and module_key = v_module
      and coalesce(metadata->>'source', '') = 'admin_manual';
  end if;

  return jsonb_build_object(
    'ok', true,
    'entitlement_id', v_row.id,
    'product_key', v_product,
    'module_key', v_module,
    'status', 'revoked',
    'creates_revenue', false
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5) Dispatcher — single audit owner; writers do not double-audit
-- ---------------------------------------------------------------------------
create or replace function public.admin_provision_commercial_entitlement(
  p_organization_id uuid,
  p_product_key text,
  p_license_type text,
  p_capacity integer default null,
  p_expires_at timestamptz default null,
  p_lifetime boolean default false,
  p_reason text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(auth.role(), '');
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_result jsonb;
  v_plane text;
  v_rpc text;
  v_prior jsonb;
begin
  if not (v_role = 'authenticated' and coalesce(public.is_platform_admin(), false)) then
    raise exception 'forbidden';
  end if;

  -- DESIGN PACK FAIL-CLOSED: org-level Design Pack provisioning is blocked until
  -- Agent 2 site-scoped contract (website_id / installation_id + active Web).
  if v_product = 'design_pack' then
    raise exception 'design_pack_site_scope_required';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if v_key is null or char_length(v_key) < 8 then
    raise exception 'idempotency_required';
  end if;
  if coalesce(p_lifetime, false) and p_expires_at is not null then
    raise exception 'lifetime_and_expiry_conflict';
  end if;

  -- Dispatcher owns idempotency for the overall operation.
  select result into v_prior
  from public.admin_commercial_provision_audit
  where organization_id = p_organization_id and idempotency_key = v_key
  order by created_at desc
  limit 1;
  if v_prior is not null then
    return coalesce(v_prior, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end if;

  if v_product = 'sales_partner_commercial' then
    v_plane := 'sales_partner_program_licenses';
    v_rpc := 'admin_assign_sales_partner_commercial_license';
    if to_regprocedure('public.admin_assign_sales_partner_commercial_license(uuid,text,text,integer,timestamptz,text)') is null then
      v_result := jsonb_build_object('ok', false, 'error', 'sales_partner_rpc_absent');
    else
      v_result := public.admin_assign_sales_partner_commercial_license(
        p_organization_id,
        coalesce(nullif(v_type, ''), 'starter'),
        v_reason,
        p_capacity,
        case when coalesce(p_lifetime, false) then null else p_expires_at end,
        v_key || ':sp'
      );
    end if;

  elsif v_product in ('kompis_web', 'website_kompis') and v_type = 'extra_site_capacity' then
    v_plane := 'organization_domain_license_pool';
    v_rpc := 'admin_provision_domain_license_capacity';
    if to_regprocedure('public.admin_provision_domain_license_capacity(uuid,integer,text,text)') is null then
      v_result := jsonb_build_object('ok', false, 'error', 'domain_capacity_rpc_absent');
    else
      v_result := public.admin_provision_domain_license_capacity(
        p_organization_id,
        coalesce(p_capacity, 1),
        v_reason,
        v_key || ':domain'
      );
    end if;

  elsif v_product in ('kompis_web', 'website_kompis', 'kompis_bedrift') then
    v_plane := 'tenant_modules_or_product_access';
    v_rpc := 'admin_provision_product_entitlement';
    v_result := public.admin_provision_product_entitlement(
      p_organization_id,
      v_product,
      coalesce(nullif(v_type, ''), 'admin_manual'),
      p_capacity,
      p_expires_at,
      coalesce(p_lifetime, false),
      v_reason,
      v_key || ':ent'
    );

  else
    v_plane := 'unsupported';
    v_rpc := null;
    v_result := jsonb_build_object('ok', false, 'error', 'product_unsupported');
  end if;

  insert into public.admin_commercial_provision_audit (
    organization_id, product_key, license_type, capacity, expires_at, lifetime,
    reason, actor_user_id, idempotency_key, plane, rpc_name, result
  ) values (
    p_organization_id, v_product, v_type, p_capacity, p_expires_at, coalesce(p_lifetime, false),
    v_reason, auth.uid(), v_key, v_plane, v_rpc, coalesce(v_result, '{}'::jsonb)
  );

  return coalesce(v_result, jsonb_build_object('ok', false, 'error', 'empty_result'));
end;
$$;

revoke all on function public.admin_provision_product_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) from public, anon;
grant execute on function public.admin_provision_product_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) to authenticated;

revoke all on function public.admin_revoke_commercial_product_entitlement(
  uuid, text, text, text
) from public, anon;
grant execute on function public.admin_revoke_commercial_product_entitlement(
  uuid, text, text, text
) to authenticated;

revoke all on function public.admin_provision_commercial_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) from public, anon;
grant execute on function public.admin_provision_commercial_entitlement(
  uuid, text, text, integer, timestamptz, boolean, text, text
) to authenticated;

-- POSTFLIGHT
--   Applying alone writes zero entitlements.
--   anon cannot EXECUTE (permission denied).
--   Non-admin authenticated → forbidden.
--   design_pack raises design_pack_site_scope_required (fail closed).
--   paid tenant_modules source blocks overwrite.
