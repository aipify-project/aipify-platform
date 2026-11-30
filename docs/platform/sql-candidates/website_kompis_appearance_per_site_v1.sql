-- PREPARED_ONLY — do not apply until exact owner Staging/Production YES.
-- AIPIFY — Website Kompis appearance draft + published snapshot PER INSTALLATION V1
--
-- PURPOSE
--   Align appearance persistence with YES_DESIGN_PACK_SITE_SCOPE=per_site_license.
--   Organization-scoped draft/publish alone cannot license premium themes per website.
--
-- EFFECTS (when applied)
--   + public.website_kompis_appearance_settings_by_install
--   + public.website_kompis_appearance_published_by_install
--   + get/upsert/publish RPCs scoped by authorized installation_id
--   + get_public_website_kompis_appearance_published(uuid) prefers per-install published row
--
-- NON-EFFECTS
--   Does NOT drop organization-scoped website_kompis_appearance_settings
--   Does NOT grant EXECUTE (see companion grants candidate)
--   Does NOT mutate Website Kompis public-chain embed/widget files
--   Does NOT flip WRITER_LIVE / PUBLISH_LIVE
--
-- DEPENDS ON
--   website_kompis_appearance_settings (org draft — already applied)
--   get_app_organization_context()
--   public.installations(id, customer_id, status)
--   public.customer_domains(installation_id, customer_id, verification_status, status)
--
-- SECURITY
--   security definer · search_path=public · revoke all from public/anon/authenticated
--   Writes require auth.uid() + org match + installation.customer_id = org
--   Public read: verified active domain only · allowlisted presentation fields only
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES → YES_DESIGN_PACK_APPEARANCE_PER_SITE_SQL
-- ROLLBACK
--   DROP FUNCTION public.get_public_website_kompis_appearance_published(uuid);
--   DROP FUNCTION public.publish_website_kompis_appearance_settings_for_install(uuid, text);
--   DROP FUNCTION public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text);
--   DROP FUNCTION public.get_website_kompis_appearance_settings_for_install(uuid);
--   DROP TABLE public.website_kompis_appearance_published_by_install;
--   DROP TABLE public.website_kompis_appearance_settings_by_install;

begin;

create table if not exists public.website_kompis_appearance_settings_by_install (
  organization_id uuid not null,
  installation_id uuid not null references public.installations(id),
  accent_token text not null
    check (accent_token in ('companion_purple', 'soft_indigo', 'slate')),
  welcome_message text
    check (welcome_message is null or char_length(welcome_message) <= 160),
  show_branding boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid null,
  primary key (organization_id, installation_id)
);

create table if not exists public.website_kompis_appearance_published_by_install (
  organization_id uuid not null,
  installation_id uuid not null references public.installations(id),
  accent_token text not null
    check (accent_token in ('companion_purple', 'soft_indigo', 'slate')),
  welcome_message text
    check (welcome_message is null or char_length(welcome_message) <= 160),
  show_branding boolean not null default true,
  published_at timestamptz not null default now(),
  published_by uuid null,
  schema_version text not null default 'public_appearance_site_v1',
  primary key (organization_id, installation_id)
);

revoke all on table public.website_kompis_appearance_settings_by_install from public, anon, authenticated;
revoke all on table public.website_kompis_appearance_published_by_install from public, anon, authenticated;

create or replace function public.get_website_kompis_appearance_settings_for_install(
  p_installation_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_user uuid := auth.uid();
  v_row public.website_kompis_appearance_settings_by_install%rowtype;
begin
  if v_user is null or p_installation_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  begin
    select (public.get_app_organization_context()->>'organization_id')::uuid into v_org;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end;

  if v_org is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if not exists (
    select 1 from public.installations i
    where i.id = p_installation_id
      and i.customer_id = v_org
      and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
  ) then
    return jsonb_build_object('ok', false, 'error', 'install_not_authorized');
  end if;

  select * into v_row
  from public.website_kompis_appearance_settings_by_install
  where organization_id = v_org and installation_id = p_installation_id;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'exists', false,
      'organization_id', v_org,
      'installation_id', p_installation_id,
      'accent_token', 'companion_purple',
      'welcome_message', null,
      'show_branding', true
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'exists', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'accent_token', v_row.accent_token,
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'updated_at', v_row.updated_at
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end;
$$;

create or replace function public.upsert_website_kompis_appearance_settings_for_install(
  p_installation_id uuid,
  p_accent_token text,
  p_welcome_message text,
  p_show_branding boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_user uuid := auth.uid();
  v_row public.website_kompis_appearance_settings_by_install%rowtype;
  v_welcome text;
begin
  if v_user is null or p_installation_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'idempotency_required');
  end if;
  if p_accent_token is null or p_accent_token not in ('companion_purple', 'soft_indigo', 'slate') then
    return jsonb_build_object('ok', false, 'error', 'invalid_accent');
  end if;

  v_welcome := nullif(btrim(coalesce(p_welcome_message, '')), '');
  if v_welcome is not null and char_length(v_welcome) > 160 then
    return jsonb_build_object('ok', false, 'error', 'welcome_too_long');
  end if;

  begin
    select (public.get_app_organization_context()->>'organization_id')::uuid into v_org;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end;

  if v_org is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if not exists (
    select 1 from public.installations i
    where i.id = p_installation_id
      and i.customer_id = v_org
      and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
  ) then
    return jsonb_build_object('ok', false, 'error', 'install_not_authorized');
  end if;

  insert into public.website_kompis_appearance_settings_by_install (
    organization_id, installation_id, accent_token, welcome_message, show_branding, updated_at, updated_by
  ) values (
    v_org, p_installation_id, p_accent_token, v_welcome, coalesce(p_show_branding, true), now(), v_user
  )
  on conflict (organization_id, installation_id) do update
    set accent_token = excluded.accent_token,
        welcome_message = excluded.welcome_message,
        show_branding = true,
        updated_at = now(),
        updated_by = excluded.updated_by
  returning * into strict v_row;

  return jsonb_build_object(
    'ok', true,
    'saved', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'accent_token', v_row.accent_token,
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'idempotency_key', p_idempotency_key
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end;
$$;

create or replace function public.publish_website_kompis_appearance_settings_for_install(
  p_installation_id uuid,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_user uuid := auth.uid();
  v_draft public.website_kompis_appearance_settings_by_install%rowtype;
  v_row public.website_kompis_appearance_published_by_install%rowtype;
begin
  if v_user is null or p_installation_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'idempotency_required');
  end if;

  begin
    select (public.get_app_organization_context()->>'organization_id')::uuid into v_org;
  exception when others then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end;

  if v_org is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  if not exists (
    select 1 from public.installations i
    where i.id = p_installation_id
      and i.customer_id = v_org
      and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
  ) then
    return jsonb_build_object('ok', false, 'error', 'install_not_authorized');
  end if;

  select * into v_draft
  from public.website_kompis_appearance_settings_by_install
  where organization_id = v_org and installation_id = p_installation_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'draft_missing');
  end if;

  insert into public.website_kompis_appearance_published_by_install (
    organization_id, installation_id, accent_token, welcome_message, show_branding,
    published_at, published_by, schema_version
  ) values (
    v_org, p_installation_id, v_draft.accent_token, v_draft.welcome_message, true,
    now(), v_user, 'public_appearance_site_v1'
  )
  on conflict (organization_id, installation_id) do update
    set accent_token = excluded.accent_token,
        welcome_message = excluded.welcome_message,
        show_branding = true,
        published_at = now(),
        published_by = excluded.published_by,
        schema_version = excluded.schema_version
  returning * into strict v_row;

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'accent_token', v_row.accent_token,
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'published_at', v_row.published_at,
    'schema_version', v_row.schema_version,
    'idempotency_key', p_idempotency_key
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end;
$$;

-- Prefer per-install published row; safe fallback when missing (does not invent tenant data).
create or replace function public.get_public_website_kompis_appearance_published(
  p_install_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_row public.website_kompis_appearance_published_by_install%rowtype;
begin
  if p_install_id is null then
    return jsonb_build_object(
      'ok', true, 'exists', false, 'schema_version', 'public_appearance_site_v1',
      'accent_token', 'companion_purple', 'welcome_message', null,
      'show_branding', true, 'visitor_bound', false
    );
  end if;

  select i.customer_id into v_tenant
  from public.installations i
  where i.id = p_install_id
    and coalesce(i.status, '') not in ('revoked', 'deleted', 'disabled')
  limit 1;

  if v_tenant is null then
    return jsonb_build_object('ok', false, 'error', 'install_not_found');
  end if;

  if not exists (
    select 1 from public.customer_domains cd
    where cd.installation_id = p_install_id
      and cd.customer_id = v_tenant
      and coalesce(cd.verification_status, '') = 'verified'
      and coalesce(cd.status, '') = 'active'
  ) then
    return jsonb_build_object('ok', false, 'error', 'domain_not_bound');
  end if;

  select * into v_row
  from public.website_kompis_appearance_published_by_install
  where organization_id = v_tenant and installation_id = p_install_id;

  if not found then
    return jsonb_build_object(
      'ok', true, 'exists', false, 'schema_version', 'public_appearance_site_v1',
      'accent_token', 'companion_purple', 'welcome_message', null,
      'show_branding', true, 'visitor_bound', false
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'exists', true,
    'schema_version', v_row.schema_version,
    'accent_token', v_row.accent_token,
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'visitor_bound', false
  );
exception when others then
  return jsonb_build_object(
    'ok', true, 'exists', false, 'schema_version', 'public_appearance_site_v1',
    'accent_token', 'companion_purple', 'welcome_message', null,
    'show_branding', true, 'visitor_bound', false, 'fallback', true
  );
end;
$$;

revoke all on function public.get_website_kompis_appearance_settings_for_install(uuid) from public, anon, authenticated;
revoke all on function public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text) from public, anon, authenticated;
revoke all on function public.publish_website_kompis_appearance_settings_for_install(uuid, text) from public, anon, authenticated;
revoke all on function public.get_public_website_kompis_appearance_published(uuid) from public, anon, authenticated;

commit;
