-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_V25_ADMIN_PROVISION_COMMERCIAL_ENTITLEMENT
-- Environment: Production Core qbcqoixhrvhnuwphefvw
--
-- PURPOSE
-- Shared Platform Admin commercial entitlement dispatcher for published products.
-- Does NOT invent a parallel licensing system.
-- Routes to product-specific planes:
--   sales_partner_commercial → admin_assign_sales_partner_commercial_license (separate candidate)
--   kompis_web extra_site_capacity → admin_provision_domain_license_capacity (domain gate candidate)
--   kompis_web / kompis_bedrift module access → admin_provision_product_module_access (this file)
-- Never creates Stripe customers, invoices, payment_events, or revenue.
--
-- DEPENDENCY
-- Prefer apply after:
--   YES_V24/V25_ADMIN_ASSIGN_COMMERCIAL_LICENSE_SCHEMA (SP function)
--   YES_V25_DOMAIN_PURCHASE_PAYMENT_GATE (domain admin capacity RPC)
-- This file alone installs module-access provision + dispatcher; zero grants without execute call.
--
-- PREFLIGHT
--   select to_regprocedure('public.admin_provision_commercial_entitlement(uuid,text,text,integer,timestamptz,boolean,text,text)') is null;
--   select to_regprocedure('public.admin_provision_product_module_access(uuid,text,text,text)') is null;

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

create or replace function public.admin_provision_product_module_access(
  p_organization_id uuid,
  p_product_key text,
  p_reason text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_module text;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;

  v_module := case v_product
    when 'kompis_web' then 'website_kompis'
    when 'website_kompis' then 'website_kompis'
    when 'kompis_bedrift' then 'kompis_bedrift'
    else null
  end;
  if v_module is null then
    raise exception 'product_unsupported';
  end if;

  -- Fail closed if tenant module table/helpers are absent in this environment.
  if to_regclass('public.tenant_modules') is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'tenant_modules_unavailable',
      'message', 'Product module plane not present — do not invent parallel entitlement'
    );
  end if;

  -- Idempotent: if audit already recorded success for key, return it.
  if v_key is not null and exists (
    select 1 from public.admin_commercial_provision_audit
    where organization_id = p_organization_id
      and idempotency_key = v_key
      and (result->>'ok') = 'true'
  ) then
    return jsonb_build_object('ok', true, 'idempotent', true, 'idempotency_key', v_key);
  end if;

  -- Minimal enablement — exact column set must match live tenant_modules.
  -- If schema differs, function returns structured error (no silent invent).
  begin
    execute format(
      'insert into public.tenant_modules (organization_id, module_key, status, updated_at)
       values ($1, $2, %L, now())
       on conflict (organization_id, module_key)
       do update set status = excluded.status, updated_at = now()',
      'enabled'
    ) using p_organization_id, v_module;
  exception when others then
    return jsonb_build_object(
      'ok', false,
      'error', 'tenant_modules_write_failed',
      'message', sqlerrm
    );
  end;

  insert into public.admin_commercial_provision_audit (
    organization_id, product_key, license_type, capacity, expires_at, lifetime,
    reason, actor_user_id, idempotency_key, plane, rpc_name, result
  ) values (
    p_organization_id, v_product, 'admin_manual', null, null, false,
    v_reason, auth.uid(), v_key, 'tenant_modules_or_product_access',
    'admin_provision_product_module_access',
    jsonb_build_object('ok', true, 'module_key', v_module, 'creates_revenue', false)
  );

  return jsonb_build_object('ok', true, 'module_key', v_module, 'creates_revenue', false);
end;
$$;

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
  v_product text := lower(trim(coalesce(p_product_key, '')));
  v_type text := lower(trim(coalesce(p_license_type, '')));
  v_reason text := trim(coalesce(p_reason, ''));
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_result jsonb;
begin
  if not coalesce(public.is_platform_admin(), false) then
    raise exception 'forbidden';
  end if;
  if p_organization_id is null then
    raise exception 'organization_required';
  end if;
  if char_length(v_reason) < 8 then
    raise exception 'reason_required';
  end if;
  if p_lifetime and p_expires_at is not null then
    raise exception 'lifetime_and_expiry_conflict';
  end if;

  if v_key is not null and exists (
    select 1 from public.admin_commercial_provision_audit
    where organization_id = p_organization_id
      and idempotency_key = v_key
      and (result->>'ok') = 'true'
  ) then
    select result into v_result
    from public.admin_commercial_provision_audit
    where organization_id = p_organization_id and idempotency_key = v_key
    order by created_at desc limit 1;
    return coalesce(v_result, '{}'::jsonb) || jsonb_build_object('idempotent', true);
  end if;

  if v_product = 'sales_partner_commercial' then
    if to_regprocedure('public.admin_assign_sales_partner_commercial_license(uuid,text,text,integer,timestamptz,text)') is null then
      return jsonb_build_object('ok', false, 'error', 'sales_partner_rpc_absent');
    end if;
    v_result := public.admin_assign_sales_partner_commercial_license(
      p_organization_id,
      coalesce(nullif(v_type, ''), 'starter'),
      v_reason,
      p_capacity,
      case when p_lifetime then null else p_expires_at end,
      v_key
    );
  elsif v_product = 'kompis_web' and v_type = 'extra_site_capacity' then
    if to_regprocedure('public.admin_provision_domain_license_capacity(uuid,integer,text,text)') is null then
      return jsonb_build_object('ok', false, 'error', 'domain_capacity_rpc_absent');
    end if;
    v_result := public.admin_provision_domain_license_capacity(
      p_organization_id,
      coalesce(p_capacity, 1),
      v_reason,
      v_key
    );
  elsif v_product in ('kompis_web', 'kompis_bedrift', 'website_kompis') then
    v_result := public.admin_provision_product_module_access(
      p_organization_id, v_product, v_reason, v_key
    );
  elsif v_product in ('design_pack', 'kompis_design') then
    -- design_pack is the Agent 2 catalog key; kompis_design kept as legacy alias.
    -- Secure V25 YES must mint real Design plane entitlements (capability kompis_design_studio)
    -- with website scope + active Web prerequisite. This stub refuses until that apply.
    return jsonb_build_object(
      'ok', false,
      'error', 'design_plane_requires_secure_v25_yes',
      'product_key', 'design_pack',
      'capability', 'kompis_design_studio',
      'message', 'Apply secure admin_provision_commercial_entitlement YES before Design Pack grants'
    );
  else
    return jsonb_build_object('ok', false, 'error', 'product_unsupported');
  end if;

  insert into public.admin_commercial_provision_audit (
    organization_id, product_key, license_type, capacity, expires_at, lifetime,
    reason, actor_user_id, idempotency_key, plane, rpc_name, result
  ) values (
    p_organization_id, v_product, v_type, p_capacity, p_expires_at, coalesce(p_lifetime, false),
    v_reason, auth.uid(), v_key, 'dispatcher', 'admin_provision_commercial_entitlement',
    coalesce(v_result, '{}'::jsonb)
  );

  return coalesce(v_result, jsonb_build_object('ok', false, 'error', 'empty_result'));
end;
$$;

revoke all on function public.admin_provision_product_module_access(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.admin_provision_commercial_entitlement(uuid, text, text, integer, timestamptz, boolean, text, text) from public, anon, authenticated;
-- Grant to authenticated platform admins only after apply review (owner YES).

-- POSTFLIGHT
--   Functions exist; applying this file alone writes zero entitlements.
--   No payment_events / Stripe artifacts created.
