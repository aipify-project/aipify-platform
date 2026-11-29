-- CANDIDATE ONLY. Do not apply without YES_AGENT4_V14_STAGING_TENANT_MODULES_MIN.
-- Env: Staging auedugihkduoaikfusqe only.
-- Required after branding write-gate repair so gate-on writes can check
-- sales_partner_commercial without inventing licenses.
--
-- Creates:
--   public.tenant_modules (core columns only)
--   public._core_tenant_module_row_enabled(uuid, text)
--   public.is_tenant_module_enabled(uuid, text)
--
-- NON-EFFECTS
--   No seed rows. No automatic sales_partner_commercial license.
--   No DROP. No Production data copy. No broad grants to clients on the table.
--   Helpers are security definer; table stays revoked from anon/authenticated.
--
-- DEPENDENCY
--   public.customers must exist. Prefer applying
--   20261129156000_staging_customers_identity_columns_min_v1.sql first so
--   tenant_id semantics match Production customer ids.
--   public._app_resolve_customer_tenant_for_auth() must exist (already on Staging).

begin;

create table if not exists public.tenant_modules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.customers (id) on delete cascade,
  module_key text not null,
  suite_key text,
  enabled boolean not null default true,
  licensed boolean not null default false,
  status text not null default 'enabled' check (
    status in ('enabled', 'disabled', 'trial', 'beta', 'deprecated', 'enterprise_only')
  ),
  activated_at timestamptz,
  expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, module_key)
);

create index if not exists tenant_modules_tenant_idx
  on public.tenant_modules (tenant_id, licensed, enabled);

alter table public.tenant_modules enable row level security;
revoke all on table public.tenant_modules from public, anon, authenticated;

create or replace function public._core_tenant_module_row_enabled(
  p_tenant_id uuid,
  p_module_key text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.tenant_modules;
begin
  if p_tenant_id is null or coalesce(nullif(btrim(p_module_key), ''), '') = '' then
    return false;
  end if;

  select *
  into v_row
  from public.tenant_modules
  where tenant_id = p_tenant_id
    and module_key = p_module_key
  limit 1;

  if v_row.id is null then
    return false;
  end if;

  return v_row.licensed
    and v_row.enabled
    and v_row.status in ('enabled', 'trial', 'beta');
end;
$$;

create or replace function public.is_tenant_module_enabled(
  p_tenant_id uuid,
  p_module_key text
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_res jsonb;
  v_customer_id uuid;
  v_state text;
begin
  if p_tenant_id is null or coalesce(nullif(btrim(p_module_key), ''), '') = '' then
    return false;
  end if;

  if coalesce(auth.jwt()->>'role', '') = 'service_role' then
    return public._core_tenant_module_row_enabled(p_tenant_id, p_module_key);
  end if;

  if auth.uid() is null then
    return false;
  end if;

  begin
    v_res := public._app_resolve_customer_tenant_for_auth();
  exception
    when others then
      return false;
  end;

  v_state := coalesce(v_res->>'resolution_state', '');
  if v_state in ('selection_required', 'membership_missing') or v_state = '' then
    return false;
  end if;

  begin
    v_customer_id := nullif(v_res->>'customer_id', '')::uuid;
  exception
    when others then
      return false;
  end;

  if v_customer_id is null or p_tenant_id is distinct from v_customer_id then
    return false;
  end if;

  return public._core_tenant_module_row_enabled(p_tenant_id, p_module_key);
end;
$$;

revoke all on function public._core_tenant_module_row_enabled(uuid, text)
  from public, anon, authenticated;
revoke all on function public.is_tenant_module_enabled(uuid, text)
  from public, anon, authenticated;
grant execute on function public.is_tenant_module_enabled(uuid, text) to authenticated;

commit;
