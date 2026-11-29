-- CANDIDATE ONLY. Do not apply without YES_AGENT4_V13_PRODUCTION_BRANDING_FOUNDATION.
-- Env: Production qbcqoixhrvhnuwphefvw only, and only after the Staging repair
-- 20261129153000 is applied and a direct authenticated call is shown to raise
-- 42501 while writes_enabled is false.
-- Do not apply docs/platform/sql-candidates/sales_partner_program_branding_v1_executable.sql
-- (SHA256 87ab00da14dbcd7efced5ee3fb1bd4318a3802e482958829abf08fd2402eb2cc).
-- This foundation includes the same branding table and read RPC, plus the database
-- writer gate default false. It does not turn the gate on and does not flip
-- SALES_PARTNER_BRANDING_WRITES_ACTIVATED.
-- No seed. No DROP. No email. No new users.

begin;

create table if not exists public.sales_partner_program_branding (
  id uuid primary key default gen_random_uuid(),
  owner_organization_id uuid not null,
  program_key text not null default 'tenant_commercial',
  company_name text not null,
  program_name text not null,
  logo_path text,
  logo_content_type text,
  primary_color text not null default '#7C3AED',
  secondary_color text not null default '#6366F1',
  website_url text,
  support_contact text,
  contact_email text,
  sender_display_name text,
  reply_to_email text,
  custom_from_allowed boolean not null default false,
  terms_url text,
  privacy_url text,
  social_links jsonb not null default '[]'::jsonb,
  program_locales text[] not null default array['en']::text[],
  default_locale text not null default 'en',
  allow_remove_vendor_attribution boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_organization_id, program_key),
  constraint sales_partner_branding_vendor_lock
    check (allow_remove_vendor_attribution = false),
  constraint sales_partner_branding_hex_primary
    check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint sales_partner_branding_hex_secondary
    check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint sales_partner_branding_logo_mime
    check (
      logo_content_type is null
      or logo_content_type in ('image/png', 'image/jpeg', 'image/webp')
    ),
  constraint sales_partner_branding_program_key
    check (program_key in ('tenant_commercial'))
);

create index if not exists sales_partner_program_branding_org_idx
  on public.sales_partner_program_branding (owner_organization_id);

revoke all on table public.sales_partner_program_branding from public, anon, authenticated;

-- Resolve a real organizations.id for the caller (never trust client org IDs).
create or replace function public._sp_branding_resolve_organization()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_user_id uuid;
  v_payload jsonb;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select u.id into v_user_id
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  -- Prefer APP tenant resolver when present.
  if to_regprocedure('public._app_resolve_customer_tenant_for_auth()') is not null then
    begin
      v_payload := public._app_resolve_customer_tenant_for_auth();
      v_org := nullif(v_payload->>'organization_id', '')::uuid;
    exception when others then
      v_org := null;
    end;
  end if;

  if v_org is null or not exists (select 1 from public.organizations o where o.id = v_org) then
    v_org := public._presence_tenant_for_auth();
  end if;

  if v_org is null or not exists (select 1 from public.organizations o where o.id = v_org) then
    if v_user_id is not null then
      select ouc.organization_id into v_org
      from public.organization_user_context ouc
      where ouc.user_id = v_user_id
      limit 1;
    end if;
  end if;

  if v_org is null or not exists (select 1 from public.organizations o where o.id = v_org) then
    if v_user_id is not null then
      select ou.organization_id into v_org
      from public.organization_users ou
      where ou.user_id = v_user_id
        and ou.status = 'active'
      order by ou.joined_at nulls last, ou.created_at
      limit 1;
    end if;
  end if;

  if v_org is null or not exists (select 1 from public.organizations o where o.id = v_org) then
    raise exception 'Organization context required' using errcode = 'P0001';
  end if;

  return v_org;
end;
$$;

create or replace function public._sp_branding_require_member(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if public.is_platform_admin() then
    return;
  end if;

  select u.id into v_user_id
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user_id is null then
    raise exception 'Access denied for organization' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_organization_id
      and ou.user_id = v_user_id
      and ou.status = 'active'
  ) then
    return;
  end if;

  raise exception 'Access denied for organization' using errcode = '42501';
end;
$$;

create or replace function public._sp_branding_require_admin(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if public.is_platform_admin() then
    return;
  end if;

  -- Prefer Production/APP helper when present.
  if to_regprocedure('public._app_has_canonical_admin_capability()') is not null then
    if public._app_has_canonical_admin_capability() then
      -- still require membership or platform path for tenant scope
      null;
    end if;
  end if;

  select u.id, u.role into v_user_id, v_role
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user_id is null then
    raise exception 'Owner or admin role required' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_organization_id
      and ou.user_id = v_user_id
      and ou.status = 'active'
      and ou.role in ('owner', 'admin')
  ) then
    return;
  end if;

  if v_role in ('owner', 'admin') and exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_organization_id
      and ou.user_id = v_user_id
      and ou.status = 'active'
  ) then
    return;
  end if;

  raise exception 'Owner or admin role required' using errcode = '42501';
end;
$$;

create or replace function public.get_sales_partner_program_branding(p_program_key text default 'tenant_commercial')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_key text;
  v_row public.sales_partner_program_branding%rowtype;
begin
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_require_member(v_org);

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  select * into v_row
  from public.sales_partner_program_branding b
  where b.owner_organization_id = v_org
    and b.program_key = v_key
  limit 1;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'found', false,
      'persisted', false,
      'owner_organization_id', v_org,
      'program_key', v_key,
      'branding', null
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'persisted', true,
    'owner_organization_id', v_org,
    'program_key', v_key,
    'branding', jsonb_build_object(
      'id', v_row.id,
      'company_name', v_row.company_name,
      'program_name', v_row.program_name,
      'logo_path', v_row.logo_path,
      'logo_content_type', v_row.logo_content_type,
      'primary_color', v_row.primary_color,
      'secondary_color', v_row.secondary_color,
      'website_url', v_row.website_url,
      'support_contact', v_row.support_contact,
      'contact_email', v_row.contact_email,
      'sender_display_name', v_row.sender_display_name,
      'reply_to_email', v_row.reply_to_email,
      'custom_from_allowed', v_row.custom_from_allowed,
      'terms_url', v_row.terms_url,
      'privacy_url', v_row.privacy_url,
      'social_links', v_row.social_links,
      'program_locales', to_jsonb(v_row.program_locales),
      'default_locale', v_row.default_locale,
      'allow_remove_vendor_attribution', false,
      'updated_at', v_row.updated_at,
      'created_at', v_row.created_at
    )
  );
end;
$$;

create table if not exists public.sales_partner_branding_write_gate (
  gate_key text primary key,
  writes_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint sales_partner_branding_write_gate_key_chk check (gate_key = 'tenant_commercial')
);

insert into public.sales_partner_branding_write_gate (gate_key, writes_enabled)
values ('tenant_commercial', false)
on conflict (gate_key) do nothing;

alter table public.sales_partner_branding_write_gate enable row level security;
revoke all on table public.sales_partner_branding_write_gate from public, anon, authenticated;

create table if not exists public.sales_partner_branding_write_audit (
  id uuid primary key default gen_random_uuid(),
  owner_organization_id uuid not null,
  actor_auth_user_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);

alter table public.sales_partner_branding_write_audit enable row level security;
revoke all on table public.sales_partner_branding_write_audit from public, anon, authenticated;

create or replace function public._sp_branding_assert_write_actor(p_organization_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null or p_organization_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  select u.id into v_user_id
  from public.users u
  where u.auth_user_id = auth.uid()
  limit 1;

  if v_user_id is null or not exists (
    select 1
    from public.organization_users ou
    where ou.organization_id = p_organization_id
      and ou.user_id = v_user_id
      and ou.status = 'active'
      and ou.role in ('owner', 'admin')
  ) then
    raise exception 'Owner or admin role required' using errcode = '42501';
  end if;

  if to_regclass('public.csp_partner_profiles') is not null and exists (
    select 1
    from public.csp_partner_profiles c
    where c.auth_user_id = auth.uid()
  ) then
    raise exception 'csp_plane_denied' using errcode = '42501';
  end if;

  if to_regprocedure('public.is_tenant_module_enabled(uuid, text)') is null then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;

  if not coalesce(public.is_tenant_module_enabled(p_organization_id, 'sales_partner_commercial'), false) then
    raise exception 'tenant_commercial license inactive' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.upsert_sales_partner_program_branding(
  p_program_key text,
  p_company_name text,
  p_program_name text,
  p_logo_path text,
  p_logo_content_type text,
  p_primary_color text,
  p_secondary_color text,
  p_website_url text,
  p_support_contact text,
  p_contact_email text,
  p_sender_display_name text,
  p_reply_to_email text,
  p_custom_from_allowed boolean,
  p_terms_url text,
  p_privacy_url text,
  p_social_links jsonb,
  p_program_locales text[],
  p_default_locale text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_key text;
  v_row public.sales_partner_program_branding%rowtype;
  v_locales text[];
  v_default text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if not coalesce((
    select g.writes_enabled
    from public.sales_partner_branding_write_gate g
    where g.gate_key = 'tenant_commercial'
  ), false) then
    raise exception 'branding_writer_not_activated' using errcode = '42501';
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  v_key := coalesce(nullif(trim(p_program_key), ''), 'tenant_commercial');
  if v_key <> 'tenant_commercial' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_program_key');
  end if;

  if nullif(trim(p_company_name), '') is null or nullif(trim(p_program_name), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'name_required');
  end if;

  if p_primary_color is null or p_primary_color !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_primary_color');
  end if;
  if p_secondary_color is null or p_secondary_color !~ '^#[0-9A-Fa-f]{6}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_secondary_color');
  end if;

  if p_logo_content_type is not null
     and p_logo_content_type not in ('image/png', 'image/jpeg', 'image/webp') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_logo_mime');
  end if;

  if p_logo_path is not null and position(('/' || v_org::text || '/') in ('/' || p_logo_path || '/')) = 0
     and position((v_org::text || '/') in p_logo_path) = 0 then
    return jsonb_build_object('ok', false, 'reason', 'logo_path_tenant_mismatch');
  end if;

  v_locales := coalesce(p_program_locales, array['en']::text[]);
  if array_length(v_locales, 1) is null then
    v_locales := array['en']::text[];
  end if;
  v_default := coalesce(nullif(trim(p_default_locale), ''), v_locales[1], 'en');
  if not (v_default = any (v_locales)) then
    return jsonb_build_object('ok', false, 'reason', 'default_locale_not_in_program');
  end if;

  insert into public.sales_partner_program_branding (
    owner_organization_id, program_key, company_name, program_name,
    logo_path, logo_content_type, primary_color, secondary_color,
    website_url, support_contact, contact_email, sender_display_name,
    reply_to_email, custom_from_allowed, terms_url, privacy_url,
    social_links, program_locales, default_locale,
    allow_remove_vendor_attribution, updated_at
  ) values (
    v_org, v_key, trim(p_company_name), trim(p_program_name),
    nullif(trim(p_logo_path), ''), nullif(trim(p_logo_content_type), ''),
    p_primary_color, p_secondary_color,
    nullif(trim(p_website_url), ''), nullif(trim(p_support_contact), ''),
    nullif(trim(p_contact_email), ''), nullif(trim(p_sender_display_name), ''),
    nullif(trim(p_reply_to_email), ''), coalesce(p_custom_from_allowed, false),
    nullif(trim(p_terms_url), ''), nullif(trim(p_privacy_url), ''),
    coalesce(p_social_links, '[]'::jsonb), v_locales, v_default,
    false, now()
  )
  on conflict (owner_organization_id, program_key) do update set
    company_name = excluded.company_name,
    program_name = excluded.program_name,
    logo_path = excluded.logo_path,
    logo_content_type = excluded.logo_content_type,
    primary_color = excluded.primary_color,
    secondary_color = excluded.secondary_color,
    website_url = excluded.website_url,
    support_contact = excluded.support_contact,
    contact_email = excluded.contact_email,
    sender_display_name = excluded.sender_display_name,
    reply_to_email = excluded.reply_to_email,
    custom_from_allowed = excluded.custom_from_allowed,
    terms_url = excluded.terms_url,
    privacy_url = excluded.privacy_url,
    social_links = excluded.social_links,
    program_locales = excluded.program_locales,
    default_locale = excluded.default_locale,
    allow_remove_vendor_attribution = false,
    updated_at = now()
  returning * into v_row;

  insert into public.sales_partner_branding_write_audit (
    owner_organization_id, actor_auth_user_id, action
  ) values (v_org, auth.uid(), 'upsert');

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'persisted', true,
    'idempotency_key', nullif(trim(p_idempotency_key), ''),
    'owner_organization_id', v_org,
    'program_key', v_key,
    'branding', jsonb_build_object(
      'id', v_row.id,
      'company_name', v_row.company_name,
      'program_name', v_row.program_name,
      'logo_path', v_row.logo_path,
      'logo_content_type', v_row.logo_content_type,
      'primary_color', v_row.primary_color,
      'secondary_color', v_row.secondary_color,
      'website_url', v_row.website_url,
      'support_contact', v_row.support_contact,
      'contact_email', v_row.contact_email,
      'sender_display_name', v_row.sender_display_name,
      'reply_to_email', v_row.reply_to_email,
      'custom_from_allowed', v_row.custom_from_allowed,
      'terms_url', v_row.terms_url,
      'privacy_url', v_row.privacy_url,
      'social_links', v_row.social_links,
      'program_locales', to_jsonb(v_row.program_locales),
      'default_locale', v_row.default_locale,
      'allow_remove_vendor_attribution', false,
      'updated_at', v_row.updated_at,
      'created_at', v_row.created_at
    )
  );
end;
$$;

revoke all on function public._sp_branding_assert_write_actor(uuid) from public, anon, authenticated;
revoke all on function public._sp_branding_resolve_organization() from public, anon, authenticated;
revoke all on function public._sp_branding_require_member(uuid) from public, anon, authenticated;
revoke all on function public._sp_branding_require_admin(uuid) from public, anon, authenticated;
revoke all on function public.get_sales_partner_program_branding(text) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_program_branding(
  text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text[], text, text
) from public, anon, authenticated;

grant execute on function public.get_sales_partner_program_branding(text) to authenticated;
grant execute on function public.upsert_sales_partner_program_branding(
  text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text[], text, text
) to authenticated;

commit;
