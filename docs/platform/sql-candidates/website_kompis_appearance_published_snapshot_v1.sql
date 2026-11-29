-- PREPARED_ONLY — do not apply until exact owner Staging/Production YES.
-- AIPIFY — Website Kompis published appearance snapshot V1 (complete candidate)
--
-- PURPOSE
--   Separate published snapshot from APP draft settings so visitor widgets never
--   read unpublished drafts. Public read returns allowlisted presentation fields only.
--
-- EFFECTS (when applied)
--   + public.website_kompis_appearance_published
--   + public.publish_website_kompis_appearance_settings(text)
--   + public.get_public_website_kompis_appearance_published(uuid)
--   revoke all from public/anon/authenticated (grants deferred to grants candidate)
--
-- NON-EFFECTS
--   Does NOT grant anon/authenticated EXECUTE (see grants candidate)
--   Does NOT mutate Website Kompis public-chain embed/widget files
--   Does NOT flip APP writer gate
--
-- DEPENDS ON
--   website_kompis_appearance_settings (draft)
--   get_app_organization_context()
--   public.installations(id, customer_id, status)
--   public.customer_domains(installation_id, customer_id, verification_status, status)
--   Tenant key: published.organization_id aligns with installations.customer_id
--     (same convention as organization_subscriptions.organization_id = customers.id)
--
-- APPLY_BLOCKED_UNTIL_OWNER_YES
-- ROLLBACK
--   DROP FUNCTION public.get_public_website_kompis_appearance_published(uuid);
--   DROP FUNCTION public.publish_website_kompis_appearance_settings(text);
--   DROP TABLE public.website_kompis_appearance_published;

begin;

create table if not exists public.website_kompis_appearance_published (
  organization_id uuid primary key,
  accent_token text not null
    check (accent_token in ('companion_purple', 'soft_indigo', 'slate')),
  welcome_message text
    check (welcome_message is null or char_length(welcome_message) <= 160),
  show_branding boolean not null default true,
  published_at timestamptz not null default now(),
  published_by uuid null,
  schema_version text not null default 'public_appearance_v1'
);

revoke all on table public.website_kompis_appearance_published from public, anon, authenticated;

create or replace function public.publish_website_kompis_appearance_settings(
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
  v_draft public.website_kompis_appearance_settings%rowtype;
  v_row public.website_kompis_appearance_published%rowtype;
begin
  if v_user is null then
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

  select * into v_draft
  from public.website_kompis_appearance_settings
  where organization_id = v_org;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'draft_missing');
  end if;

  insert into public.website_kompis_appearance_published (
    organization_id, accent_token, welcome_message, show_branding,
    published_at, published_by, schema_version
  ) values (
    v_org, v_draft.accent_token, v_draft.welcome_message, v_draft.show_branding,
    now(), v_user, 'public_appearance_v1'
  )
  on conflict (organization_id) do update
    set accent_token = excluded.accent_token,
        welcome_message = excluded.welcome_message,
        show_branding = excluded.show_branding,
        published_at = now(),
        published_by = excluded.published_by,
        schema_version = excluded.schema_version
  returning * into strict v_row;

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_row.organization_id,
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
  v_row public.website_kompis_appearance_published%rowtype;
begin
  if p_install_id is null then
    return jsonb_build_object(
      'ok', true,
      'exists', false,
      'schema_version', 'public_appearance_v1',
      'accent_token', 'companion_purple',
      'welcome_message', null,
      'show_branding', true,
      'visitor_bound', false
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
    select 1
    from public.customer_domains cd
    where cd.installation_id = p_install_id
      and cd.customer_id = v_tenant
      and coalesce(cd.verification_status, '') = 'verified'
      and coalesce(cd.status, '') = 'active'
  ) then
    return jsonb_build_object('ok', false, 'error', 'domain_not_bound');
  end if;

  select * into v_row
  from public.website_kompis_appearance_published
  where organization_id = v_tenant;

  if not found then
    return jsonb_build_object(
      'ok', true,
      'exists', false,
      'schema_version', 'public_appearance_v1',
      'accent_token', 'companion_purple',
      'welcome_message', null,
      'show_branding', true,
      'visitor_bound', false
    );
  end if;

  -- Allowlisted public fields only — never organization_id, published_by, or draft data.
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
    'ok', true,
    'exists', false,
    'schema_version', 'public_appearance_v1',
    'accent_token', 'companion_purple',
    'welcome_message', null,
    'show_branding', true,
    'visitor_bound', false,
    'fallback', true
  );
end;
$$;

revoke all on function public.publish_website_kompis_appearance_settings(text) from public, anon, authenticated;
revoke all on function public.get_public_website_kompis_appearance_published(uuid) from public, anon, authenticated;

commit;
