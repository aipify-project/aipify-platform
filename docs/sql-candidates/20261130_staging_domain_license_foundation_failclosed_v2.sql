-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DOMAIN_LICENSE_FOUNDATION_FAILCLOSED_V2
-- Environment: Staging Core ONLY — auedugihkduoaikfusqe
-- Forbidden: Production qbcqoixhrvhnuwphefvw
-- Supersedes: YES_STAGING_DOMAIN_LICENSE_FOUNDATION_FAILCLOSED_V1
--   File docs/sql-candidates/20261130_staging_domain_license_foundation_failclosed_v1.sql
--   SHA256 6ff9aa3acc4b3986244d9e637671147b3b87a9ff8dcbb01cf8b91451030d94fb — DO NOT APPLY
-- Reason held: V1 Staging shim used is_platform_admin/_tcm_is_tenant_admin; Production
-- contract is _bde_require_admin → _app_has_canonical_admin_capability (super_admin or
-- users.role owner/admin). Security semantics differed — HOLD under approval batch.
--
-- ---------------------------------------------------------------------------
-- 0) Production-contract admin gates (ABSENT on Staging — required by perform)
--    Mirrors supabase/migrations/20261933200000_app_foundation_canonical_tenant_scope.sql
--    and live Production qbcqoixhrvhnuwphefvw definitions.
--    Creates ONLY if absent. Does NOT replace if already present.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public._app_has_canonical_admin_capability()') is null then
    execute $fn$
      create function public._app_has_canonical_admin_capability()
      returns boolean
      language plpgsql
      stable
      security definer
      set search_path = public
      as $body$
      declare
        v_role text;
      begin
        if auth.uid() is null then
          return false;
        end if;

        if exists (
          select 1
          from public.platform_admins pa
          where pa.auth_user_id = auth.uid()
            and pa.role = 'super_admin'
        ) then
          return true;
        end if;

        select u.role
        into v_role
        from public.users u
        where u.auth_user_id = auth.uid()
        limit 1;

        return v_role in ('owner', 'admin');
      end;
      $body$;
    $fn$;
    revoke all on function public._app_has_canonical_admin_capability() from public, anon;
    grant execute on function public._app_has_canonical_admin_capability() to authenticated, service_role;
  else
    raise notice 'staging_app_has_canonical_admin_capability_skip_existing';
  end if;

  if to_regprocedure('public._bde_require_admin()') is null then
    execute $fn$
      create function public._bde_require_admin()
      returns void
      language plpgsql
      security definer
      set search_path = public
      as $body$
      begin
        if public._app_has_canonical_admin_capability() then
          return;
        end if;
        raise exception 'Owner or admin role required';
      end;
      $body$;
    $fn$;
    revoke all on function public._bde_require_admin() from public, anon;
    grant execute on function public._bde_require_admin() to authenticated, service_role;
  else
    raise notice 'staging_bde_require_admin_skip_existing';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1) organization_domains (Production-compatible shape)
-- ---------------------------------------------------------------------------
create table if not exists public.organization_domains (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  domain text not null,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verified', 'failed', 'expired')
  ),
  verification_method text not null default 'dns_txt' check (
    verification_method in ('dns_txt', 'dns_cname', 'email', 'manual')
  ),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  domain_status text not null default 'pending' check (
    domain_status in ('pending', 'active', 'suspended', 'removed')
  ),
  connected_platform text not null default 'custom_website' check (
    connected_platform in (
      'wordpress', 'shopify', 'woocommerce', 'custom_website',
      'enterprise_integration', 'future_platform'
    )
  ),
  license_status text not null default 'included' check (
    license_status in ('included', 'licensed', 'expired', 'suspended')
  ),
  is_primary boolean not null default false,
  display_name text,
  license_purchased_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  unique (organization_id, domain)
);

alter table public.organization_domains enable row level security;
revoke all on public.organization_domains from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 2) organization_domain_license_pool
-- ---------------------------------------------------------------------------
create table if not exists public.organization_domain_license_pool (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  included_licenses integer not null default 1 check (included_licenses >= 0),
  purchased_licenses integer not null default 0 check (purchased_licenses >= 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.organization_domain_license_pool enable row level security;
revoke all on public.organization_domain_license_pool from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 3) domain_license_audit_logs
-- ---------------------------------------------------------------------------
create table if not exists public.domain_license_audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  domain_id uuid references public.organization_domains (id) on delete set null,
  actor_user_id uuid references public.users (id) on delete set null,
  action text not null,
  pack_key text,
  summary text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists domain_license_audit_logs_org_idx
  on public.domain_license_audit_logs (organization_id, created_at desc);

alter table public.domain_license_audit_logs enable row level security;
revoke all on public.domain_license_audit_logs from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 4) domain_user_assignments
-- ---------------------------------------------------------------------------
create table if not exists public.domain_user_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  domain_id uuid not null references public.organization_domains (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  assignment_role text not null default 'member',
  created_at timestamptz not null default now(),
  unique (organization_id, domain_id, user_id)
);

alter table public.domain_user_assignments enable row level security;
revoke all on public.domain_user_assignments from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 5) domain_business_pack_installations (helper dependency)
-- ---------------------------------------------------------------------------
create table if not exists public.domain_business_pack_installations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  domain_id uuid not null references public.organization_domains (id) on delete cascade,
  pack_key text not null,
  license_status text not null default 'active',
  seat_tier text,
  installed_by_user_id uuid references public.users (id) on delete set null,
  installed_at timestamptz not null default now(),
  removed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists domain_business_pack_installations_domain_idx
  on public.domain_business_pack_installations (organization_id, domain_id);

alter table public.domain_business_pack_installations enable row level security;
revoke all on public.domain_business_pack_installations from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 6) payment_events (schema only — no seed / no Stripe processing)
-- ---------------------------------------------------------------------------
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  provider text not null check (
    provider in ('klarna', 'stripe', 'vipps', 'manual', 'invoice')
  ),
  event_type text not null,
  provider_event_id text,
  status text not null default 'received',
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_customer_id_idx
  on public.payment_events (customer_id);

create index if not exists payment_events_provider_idx
  on public.payment_events (provider);

alter table public.payment_events enable row level security;
revoke all on public.payment_events from public, authenticated, anon;

-- ---------------------------------------------------------------------------
-- 7) _dl505_* helpers (Production-compatible; no apply-time invocation)
-- ---------------------------------------------------------------------------
create or replace function public._dl505_log(
  p_org_id uuid,
  p_domain_id uuid,
  p_action text,
  p_pack_key text,
  p_summary text,
  p_payload jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.domain_license_audit_logs (
    organization_id, domain_id, actor_user_id, action, pack_key, summary, payload
  ) values (
    p_org_id,
    p_domain_id,
    (select id from public.users where auth_user_id = auth.uid() limit 1),
    p_action,
    p_pack_key,
    p_summary,
    coalesce(p_payload, '{}'::jsonb)
  );
end;
$$;

create or replace function public._dl505_ensure_license_pool(p_org_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.organization_domain_license_pool (organization_id)
  values (p_org_id)
  on conflict (organization_id) do nothing;
end;
$$;

create or replace function public._dl505_license_summary(p_org_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_included int;
  v_purchased int;
  v_used int;
begin
  perform public._dl505_ensure_license_pool(p_org_id);
  select included_licenses, purchased_licenses
  into v_included, v_purchased
  from public.organization_domain_license_pool
  where organization_id = p_org_id;

  select count(*)::int into v_used
  from public.organization_domains
  where organization_id = p_org_id
    and domain_status in ('pending', 'active');

  return jsonb_build_object(
    'purchased', coalesce(v_included, 1) + coalesce(v_purchased, 0),
    'used', v_used,
    'available', greatest(0, coalesce(v_included, 1) + coalesce(v_purchased, 0) - v_used),
    'included', coalesce(v_included, 1),
    'purchased_additional', coalesce(v_purchased, 0)
  );
end;
$$;

create or replace function public._dl505_ensure_primary_domain(p_org_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_domain_id uuid;
  v_slug text;
  v_name text;
begin
  select id into v_domain_id
  from public.organization_domains
  where organization_id = p_org_id and is_primary = true
  limit 1;
  if v_domain_id is not null then
    return v_domain_id;
  end if;

  select id into v_domain_id
  from public.organization_domains
  where organization_id = p_org_id and domain_status in ('pending', 'active')
  order by created_at asc
  limit 1;
  if v_domain_id is not null then
    update public.organization_domains
    set is_primary = true, license_status = 'included'
    where id = v_domain_id;
    return v_domain_id;
  end if;

  select o.slug, o.name into v_slug, v_name
  from public.organizations o
  where o.id = p_org_id;

  insert into public.organization_domains (
    organization_id, domain, display_name, domain_status, connected_platform,
    verification_status, license_status, is_primary, verified_at
  ) values (
    p_org_id,
    coalesce(v_slug, 'app') || '.aipify.app',
    coalesce(v_name, 'Primary Domain'),
    'active',
    'custom_website',
    'verified',
    'included',
    true,
    now()
  )
  on conflict (organization_id, domain) do update set
    is_primary = true,
    license_status = 'included',
    domain_status = 'active',
    updated_at = now()
  returning id into v_domain_id;

  perform public._dl505_log(
    p_org_id, v_domain_id, 'domain_created', null,
    'Primary domain included with APP', jsonb_build_object('is_primary', true)
  );
  return v_domain_id;
end;
$$;

create or replace function public._dl505_available_domains(p_org_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._dl505_ensure_primary_domain(p_org_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'domain_id', d.id,
      'domain', d.domain,
      'display_name', coalesce(d.display_name, d.domain),
      'domain_status', d.domain_status,
      'connected_platform', d.connected_platform,
      'is_primary', d.is_primary,
      'license_status', d.license_status
    ) order by d.is_primary desc, d.domain)
    from public.organization_domains d
    where d.organization_id = p_org_id
      and d.domain_status in ('pending', 'active')
  ), '[]'::jsonb);
end;
$$;

create or replace function public._dl505_domain_installed_packs(p_org_id uuid, p_domain_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'pack_key', i.pack_key,
      'license_status', i.license_status,
      'installed_at', i.installed_at
    ) order by i.installed_at desc)
    from public.domain_business_pack_installations i
    where i.organization_id = p_org_id
      and i.domain_id = p_domain_id
      and i.license_status = 'active'
  ), '[]'::jsonb);
end;
$$;

revoke all on function public._dl505_log(uuid, uuid, text, text, text, jsonb) from public, anon;
revoke all on function public._dl505_ensure_license_pool(uuid) from public, anon;
revoke all on function public._dl505_license_summary(uuid) from public, anon;
revoke all on function public._dl505_ensure_primary_domain(uuid) from public, anon;
revoke all on function public._dl505_available_domains(uuid) from public, anon;
revoke all on function public._dl505_domain_installed_packs(uuid, uuid) from public, anon;

-- ---------------------------------------------------------------------------
-- 8) perform_domain_license_action — FAIL-CLOSED purchase from day one
-- ---------------------------------------------------------------------------
create or replace function public.perform_domain_license_action(
  p_action_type text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org_id uuid;
  v_domain_id uuid;
  v_summary jsonb;
  v_domain text;
  v_platform text;
begin
  perform public._bde_require_admin();
  v_org_id := public._presence_tenant_for_auth();
  perform public._dl505_ensure_license_pool(v_org_id);
  v_summary := public._dl505_license_summary(v_org_id);

  if p_action_type = 'create_domain' then
    if (v_summary->>'available')::int <= 0 then
      raise exception 'No available Domain License — purchase Additional Domain License in Marketplace';
    end if;

    v_domain := lower(trim(coalesce(p_payload->>'domain', '')));
    if v_domain = '' then
      raise exception 'Domain name required';
    end if;
    v_platform := coalesce(p_payload->>'connected_platform', 'custom_website');

    insert into public.organization_domains (
      organization_id, domain, display_name, domain_status, connected_platform,
      verification_status, license_status, is_primary
    ) values (
      v_org_id, v_domain, coalesce(p_payload->>'display_name', v_domain), 'pending', v_platform,
      'pending',
      case when (v_summary->>'used')::int = 0 then 'included' else 'licensed' end,
      false
    )
    returning id into v_domain_id;

    perform public._dl505_log(
      v_org_id, v_domain_id, 'domain_created', null,
      'Domain added — pending verification', p_payload
    );
    return jsonb_build_object('ok', true, 'domain_id', v_domain_id, 'message', 'Domain added');

  elsif p_action_type = 'activate_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    update public.organization_domains
    set domain_status = 'active',
        verification_status = 'verified',
        verified_at = coalesce(verified_at, now()),
        updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_activated', null, 'Domain activated', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'remove_domain' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    if exists (
      select 1 from public.organization_domains
      where id = v_domain_id and organization_id = v_org_id and is_primary
    ) then
      raise exception 'Primary domain cannot be removed';
    end if;
    update public.organization_domains
    set domain_status = 'removed', updated_at = now()
    where id = v_domain_id and organization_id = v_org_id;
    perform public._dl505_log(v_org_id, v_domain_id, 'domain_removed', null, 'Domain removed', p_payload);
    return jsonb_build_object('ok', true);

  elsif p_action_type = 'purchase_domain_license' then
    -- HARD REFUSAL — no unpaid capacity increment on Staging.
    perform public._dl505_log(
      v_org_id, null, 'domain_license_purchase_refused', null,
      'Customer purchase_domain_license refused — payment or admin provisioning required',
      coalesce(p_payload, '{}'::jsonb)
    );
    return jsonb_build_object(
      'ok', false,
      'error', 'payment_not_confirmed',
      'message', 'Domain capacity expansion requires verified payment fulfillment or Platform admin provisioning'
    );

  elsif p_action_type = 'assign_user' then
    v_domain_id := (p_payload->>'domain_id')::uuid;
    insert into public.domain_user_assignments (
      organization_id, domain_id, user_id, assignment_role
    ) values (
      v_org_id,
      v_domain_id,
      (p_payload->>'user_id')::uuid,
      coalesce(p_payload->>'assignment_role', 'member')
    )
    on conflict (organization_id, domain_id, user_id) do update
      set assignment_role = excluded.assignment_role;
    perform public._dl505_log(v_org_id, v_domain_id, 'user_assigned', null, 'User assigned to domain', p_payload);
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('ok', false, 'error', 'Unknown action');
end;
$$;

revoke all on function public.perform_domain_license_action(text, jsonb) from public, anon;
grant execute on function public.perform_domain_license_action(text, jsonb) to authenticated;

-- POSTFLIGHT
--   select to_regclass('public.organization_domain_license_pool') is not null;
--   select to_regclass('public.payment_events') is not null;
--   select to_regprocedure('public.perform_domain_license_action(text,jsonb)') is not null;
--   select pg_get_functiondef('public.perform_domain_license_action(text,jsonb)'::regprocedure)
--     like '%payment_not_confirmed%';
--   select count(*) from public.organization_domain_license_pool; -- expect 0 after schema-only apply
--   select count(*) from public.payment_events; -- expect 0
--   select count(*)::bigint from public.customers; -- still 9
;
