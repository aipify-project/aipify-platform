-- PREPARED_ONLY — APPLY_BLOCKED_UNTIL_OWNER_YES
-- Token: YES_STAGING_DESIGN_PACK_THEME_CORE_V1_RPCS
--   (Production twin: YES_PRODUCTION_DESIGN_PACK_THEME_CORE_V1_RPCS — same bytes)
-- Environment: Staging first · Production only after Staging green
-- Depends on: website_kompis_appearance_theme_core_v1.sql (schema) already applied
-- Forbidden: auth.users · Stripe · public chain file edits · arbitrary CSS persistence
--
-- PURPOSE
--   Companion RPC bodies for theme_id SoR: get / upsert / publish / public get.
--   Canonical theme_id allowlist · server-derived theme_tokens · install membership ·
--   Design Pack entitlement at write + publish · stale/revoked premium fallback ·
--   idempotency · legacy accent bridge when p_theme_id is null.
--
-- NON-EFFECTS
--   Does not flip PUBLISH_LIVE / WRITER_LIVE · does not bind public chain ·
--   does not grant Design Pack · does not create subscriptions
--
-- ROLLBACK
--   Re-apply website_kompis_appearance_per_site_v1.sql RPC bodies + grants

begin;

-- Server-side allowlisted token projection (mirrors theme-core-contract-v1.ts)
create or replace function public._kompis_theme_core_v1_entry(p_theme_id text)
returns jsonb
language sql
immutable
set search_path = public
as $$
  select case p_theme_id
    when 'aipify_classic' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','aipify_classic','tier','standard','seasonal',false,
      'accentToken','companion_purple','surface','canvas_warm','header','solid_accent',
      'bubble','rounded_soft','typography','system_sans','radiusStep',2,'shadowStep',1,
      'launcher','circle_accent','decoration','none','reducedMotionSafe',true
    )
    when 'nordic_light' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','nordic_light','tier','standard','seasonal',false,
      'accentToken','slate','surface','canvas_cool','header','solid_accent',
      'bubble','rounded_soft','typography','system_sans','radiusStep',2,'shadowStep',1,
      'launcher','circle_ring','decoration','none','reducedMotionSafe',true
    )
    when 'ocean_blue' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','ocean_blue','tier','standard','seasonal',false,
      'accentToken','soft_indigo','surface','canvas_cool','header','soft_gradient',
      'bubble','rounded_pill','typography','system_sans','radiusStep',3,'shadowStep',1,
      'launcher','circle_accent','decoration','none','reducedMotionSafe',true
    )
    when 'midnight_glass' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','midnight_glass','tier','premium','seasonal',false,
      'accentToken','companion_purple','surface','canvas_dark','header','glass_dark',
      'bubble','square_soft','typography','display_soft','radiusStep',2,'shadowStep',3,
      'launcher','rounded_square','decoration','none','reducedMotionSafe',true
    )
    when 'executive' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','executive','tier','premium','seasonal',false,
      'accentToken','slate','surface','canvas_warm','header','solid_accent',
      'bubble','square_soft','typography','executive_serif','radiusStep',1,'shadowStep',2,
      'launcher','rounded_square','decoration','none','reducedMotionSafe',true
    )
    when 'emerald' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','emerald','tier','premium','seasonal',false,
      'accentToken','soft_indigo','surface','canvas_cool','header','soft_gradient',
      'bubble','rounded_pill','typography','display_soft','radiusStep',3,'shadowStep',2,
      'launcher','circle_ring','decoration','none','reducedMotionSafe',true
    )
    when 'warm_sunset' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','warm_sunset','tier','premium','seasonal',false,
      'accentToken','companion_purple','surface','canvas_warm','header','soft_gradient',
      'bubble','rounded_soft','typography','display_soft','radiusStep',2,'shadowStep',2,
      'launcher','circle_accent','decoration','subtle_sparkle','reducedMotionSafe',true
    )
    when 'christmas' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','christmas','tier','premium','seasonal',true,
      'accentToken','companion_purple','surface','canvas_festive','header','festive_band',
      'bubble','rounded_soft','typography','display_soft','radiusStep',2,'shadowStep',2,
      'launcher','circle_ring','decoration','snow_edge','reducedMotionSafe',true
    )
    when 'winter_frost' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','winter_frost','tier','premium','seasonal',true,
      'accentToken','slate','surface','canvas_cool','header','glass_dark',
      'bubble','rounded_pill','typography','system_sans','radiusStep',3,'shadowStep',1,
      'launcher','circle_ring','decoration','snow_edge','reducedMotionSafe',true
    )
    when 'celebration' then jsonb_build_object(
      'schemaVersion','theme_core_v1','themeId','celebration','tier','premium','seasonal',true,
      'accentToken','soft_indigo','surface','canvas_festive','header','festive_band',
      'bubble','rounded_pill','typography','display_soft','radiusStep',3,'shadowStep',2,
      'launcher','rounded_square','decoration','celebration_dots','reducedMotionSafe',true
    )
    else null
  end;
$$;

create or replace function public._kompis_theme_core_v1_from_accent(p_accent text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_accent
    when 'slate' then 'nordic_light'
    when 'soft_indigo' then 'ocean_blue'
    else 'aipify_classic'
  end;
$$;

create or replace function public._kompis_theme_core_v1_design_pack_active(
  p_organization_id uuid,
  p_installation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_commercial_site_entitlements e
    where e.organization_id = p_organization_id
      and e.installation_id = p_installation_id
      and e.product_key = 'design_pack'
      and e.status = 'active'
      and e.revoked_at is null
  )
  and exists (
    select 1
    from public.admin_commercial_product_entitlements p
    where p.organization_id = p_organization_id
      and p.product_key = 'website_kompis'
      and p.status = 'active'
  );
$$;

revoke all on function public._kompis_theme_core_v1_entry(text) from public, anon, authenticated;
revoke all on function public._kompis_theme_core_v1_from_accent(text) from public, anon, authenticated;
revoke all on function public._kompis_theme_core_v1_design_pack_active(uuid, uuid) from public, anon, authenticated;

-- GET (returns theme_id + theme_tokens; legacy accent bridge)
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
  v_theme_id text;
  v_tokens jsonb;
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
    v_theme_id := 'aipify_classic';
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
    return jsonb_build_object(
      'ok', true,
      'exists', false,
      'organization_id', v_org,
      'installation_id', p_installation_id,
      'theme_id', v_theme_id,
      'theme_tokens', v_tokens,
      'accent_token', v_tokens->>'accentToken',
      'welcome_message', null,
      'show_branding', true
    );
  end if;

  v_theme_id := coalesce(
    v_row.theme_id,
    public._kompis_theme_core_v1_from_accent(v_row.accent_token)
  );
  -- Revoked premium → standard fallback for read presentation
  if (public._kompis_theme_core_v1_entry(v_theme_id)->>'tier') = 'premium'
     and not public._kompis_theme_core_v1_design_pack_active(v_org, p_installation_id) then
    v_theme_id := public._kompis_theme_core_v1_from_accent(
      coalesce(public._kompis_theme_core_v1_entry(v_theme_id)->>'accentToken', v_row.accent_token)
    );
  end if;
  v_tokens := coalesce(
    nullif(v_row.theme_tokens, '{}'::jsonb),
    public._kompis_theme_core_v1_entry(v_theme_id)
  );
  if v_tokens->>'themeId' is distinct from v_theme_id then
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'exists', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'theme_id', v_theme_id,
    'theme_tokens', v_tokens,
    'accent_token', coalesce(v_tokens->>'accentToken', v_row.accent_token),
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'updated_at', v_row.updated_at
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end;
$$;

-- UPSERT — 6th arg p_theme_id optional (NULL → legacy accent bridge)
drop function if exists public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text);

create or replace function public.upsert_website_kompis_appearance_settings_for_install(
  p_installation_id uuid,
  p_accent_token text,
  p_welcome_message text,
  p_show_branding boolean,
  p_idempotency_key text,
  p_theme_id text default null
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
  v_theme_id text;
  v_tokens jsonb;
  v_accent text;
  v_tier text;
begin
  if v_user is null or p_installation_id is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  if p_idempotency_key is null or length(btrim(p_idempotency_key)) < 8 then
    return jsonb_build_object('ok', false, 'error', 'idempotency_required');
  end if;

  v_welcome := nullif(btrim(coalesce(p_welcome_message, '')), '');
  if v_welcome is not null and char_length(v_welcome) > 160 then
    return jsonb_build_object('ok', false, 'error', 'welcome_too_long');
  end if;

  if p_theme_id is not null and btrim(p_theme_id) <> '' then
    v_theme_id := btrim(p_theme_id);
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
    if v_tokens is null then
      return jsonb_build_object('ok', false, 'error', 'invalid_theme');
    end if;
    v_accent := v_tokens->>'accentToken';
  else
    if p_accent_token is null or p_accent_token not in ('companion_purple', 'soft_indigo', 'slate') then
      return jsonb_build_object('ok', false, 'error', 'invalid_accent');
    end if;
    v_accent := p_accent_token;
    v_theme_id := public._kompis_theme_core_v1_from_accent(v_accent);
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  end if;

  v_tier := v_tokens->>'tier';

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

  if v_tier = 'premium'
     and not public._kompis_theme_core_v1_design_pack_active(v_org, p_installation_id) then
    return jsonb_build_object('ok', false, 'error', 'premium_requires_design_pack');
  end if;

  insert into public.website_kompis_appearance_settings_by_install (
    organization_id, installation_id, accent_token, welcome_message, show_branding,
    updated_at, updated_by, theme_id, theme_tokens
  ) values (
    v_org, p_installation_id, v_accent, v_welcome, coalesce(p_show_branding, true),
    now(), v_user, v_theme_id, v_tokens
  )
  on conflict (organization_id, installation_id) do update
    set accent_token = excluded.accent_token,
        welcome_message = excluded.welcome_message,
        show_branding = true,
        updated_at = now(),
        updated_by = excluded.updated_by,
        theme_id = excluded.theme_id,
        theme_tokens = excluded.theme_tokens
  returning * into strict v_row;

  return jsonb_build_object(
    'ok', true,
    'saved', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'theme_id', v_row.theme_id,
    'theme_tokens', v_row.theme_tokens,
    'accent_token', v_row.accent_token,
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'idempotency_key', p_idempotency_key
  );
exception when others then
  return jsonb_build_object('ok', false, 'error', 'unavailable');
end;
$$;

-- PUBLISH — re-check entitlement; premium revoke → standard fallback before publish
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
  v_theme_id text;
  v_tokens jsonb;
  v_accent text;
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

  v_theme_id := coalesce(
    v_draft.theme_id,
    public._kompis_theme_core_v1_from_accent(v_draft.accent_token)
  );
  v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  if v_tokens is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_theme');
  end if;

  if (v_tokens->>'tier') = 'premium'
     and not public._kompis_theme_core_v1_design_pack_active(v_org, p_installation_id) then
    v_theme_id := public._kompis_theme_core_v1_from_accent(v_tokens->>'accentToken');
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  end if;

  v_accent := v_tokens->>'accentToken';

  insert into public.website_kompis_appearance_published_by_install (
    organization_id, installation_id, accent_token, welcome_message, show_branding,
    published_at, published_by, schema_version, theme_id, theme_tokens
  ) values (
    v_org, p_installation_id, v_accent, v_draft.welcome_message, true,
    now(), v_user, 'public_appearance_theme_v1', v_theme_id, v_tokens
  )
  on conflict (organization_id, installation_id) do update
    set accent_token = excluded.accent_token,
        welcome_message = excluded.welcome_message,
        show_branding = true,
        published_at = now(),
        published_by = excluded.published_by,
        schema_version = excluded.schema_version,
        theme_id = excluded.theme_id,
        theme_tokens = excluded.theme_tokens
  returning * into strict v_row;

  return jsonb_build_object(
    'ok', true,
    'organization_id', v_row.organization_id,
    'installation_id', v_row.installation_id,
    'theme_id', v_row.theme_id,
    'theme_tokens', v_row.theme_tokens,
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

-- PUBLIC GET — allowlisted presentation; stale premium without entitlement → standard fallback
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
  v_theme_id text;
  v_tokens jsonb;
  v_default jsonb := public._kompis_theme_core_v1_entry('aipify_classic');
begin
  if p_install_id is null then
    return jsonb_build_object(
      'ok', true, 'exists', false,
      'schema_version', 'public_appearance_theme_v1',
      'theme_id', 'aipify_classic',
      'theme_tokens', v_default,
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
      'ok', true, 'exists', false,
      'schema_version', 'public_appearance_theme_v1',
      'theme_id', 'aipify_classic',
      'theme_tokens', v_default,
      'accent_token', 'companion_purple',
      'welcome_message', null,
      'show_branding', true,
      'visitor_bound', false
    );
  end if;

  v_theme_id := coalesce(
    v_row.theme_id,
    public._kompis_theme_core_v1_from_accent(v_row.accent_token)
  );
  v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  if v_tokens is null then
    v_theme_id := 'aipify_classic';
    v_tokens := v_default;
  elsif (v_tokens->>'tier') = 'premium'
        and not public._kompis_theme_core_v1_design_pack_active(v_tenant, p_install_id) then
    v_theme_id := public._kompis_theme_core_v1_from_accent(v_tokens->>'accentToken');
    v_tokens := public._kompis_theme_core_v1_entry(v_theme_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'exists', true,
    'schema_version', 'public_appearance_theme_v1',
    'theme_id', v_theme_id,
    'theme_tokens', v_tokens,
    'accent_token', coalesce(v_tokens->>'accentToken', v_row.accent_token),
    'welcome_message', v_row.welcome_message,
    'show_branding', v_row.show_branding,
    'visitor_bound', false
  );
exception when others then
  return jsonb_build_object(
    'ok', true, 'exists', false,
    'schema_version', 'public_appearance_theme_v1',
    'theme_id', 'aipify_classic',
    'theme_tokens', public._kompis_theme_core_v1_entry('aipify_classic'),
    'accent_token', 'companion_purple',
    'welcome_message', null,
    'show_branding', true,
    'visitor_bound', false,
    'fallback', true
  );
end;
$$;

revoke all on function public.get_website_kompis_appearance_settings_for_install(uuid) from public, anon, authenticated;
revoke all on function public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.publish_website_kompis_appearance_settings_for_install(uuid, text) from public, anon, authenticated;
revoke all on function public.get_public_website_kompis_appearance_published(uuid) from public, anon, authenticated;

grant execute on function public.get_website_kompis_appearance_settings_for_install(uuid) to authenticated;
grant execute on function public.upsert_website_kompis_appearance_settings_for_install(uuid, text, text, boolean, text, text) to authenticated;
grant execute on function public.publish_website_kompis_appearance_settings_for_install(uuid, text) to authenticated;
grant execute on function public.get_public_website_kompis_appearance_published(uuid) to anon, authenticated;

commit;
