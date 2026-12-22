-- PREPARED_ONLY — do not apply until exact owner YES.
-- AIPIFY Growth Partner: transliterate Nordic letters in NEW partner slugs and
-- allocate a unique slug against tracking links, aliases, and primary slugs.
-- NO_PRODUCTION_WRITE until YES. NO backfill. NO history rewrite. NO existing slug mutation.
-- Existing /p /r /s links stay on their stored slugs and aliases.
-- MUST NOT be copied into supabase/migrations until separately approved apply.

create or replace function public._gp455a_slugify_partner_slug(p_name text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_slug text;
begin
  v_slug := lower(trim(coalesce(p_name, '')));
  v_slug := replace(v_slug, 'æ', 'ae');
  v_slug := replace(v_slug, 'ø', 'o');
  v_slug := replace(v_slug, 'å', 'a');
  v_slug := replace(v_slug, 'ä', 'a');
  v_slug := replace(v_slug, 'ö', 'o');
  v_slug := replace(v_slug, 'ü', 'u');
  v_slug := regexp_replace(v_slug, '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    v_slug := 'partner';
  end if;
  return left(v_slug, 80);
end;
$$;

create or replace function public._gp455a_partner_slug_taken(p_slug text)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.growth_partner_tracking_links l where l.slug = p_slug
  ) or exists (
    select 1 from public.growth_partner_tracking_link_aliases a where a.alias_slug = p_slug
  ) or exists (
    select 1 from public.growth_partner_app_profiles p where p.primary_link_slug = p_slug
  );
$$;

revoke all on function public._gp455a_partner_slug_taken(text) from public, anon, authenticated;

create or replace function public.provision_growth_partner_tracking_link(p_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.growth_partner_app_profiles;
  v_partner_id text;
  v_base text;
  v_slug text;
  v_suffix text;
  v_link_id uuid;
  v_url text;
begin
  select * into v_profile from public.growth_partner_app_profiles where id = p_profile_id;
  if v_profile.id is null then
    raise exception 'Growth Partner profile not found';
  end if;

  if v_profile.partner_public_id is not null and v_profile.primary_link_slug is not null then
    select id into v_link_id from public.growth_partner_tracking_links
    where profile_id = p_profile_id and is_primary = true limit 1;
    v_url := public._gp455a_build_partner_url(v_profile.primary_link_slug);
    return jsonb_build_object(
      'ok', true, 'profile_id', p_profile_id, 'partner_public_id', v_profile.partner_public_id,
      'slug', v_profile.primary_link_slug, 'link_id', v_link_id, 'partner_url', v_url
    );
  end if;

  v_partner_id := public._gp455a_generate_partner_public_id();
  v_base := public._gp455a_slugify_partner_slug(v_profile.full_name);
  v_suffix := substr(replace(v_partner_id, 'partner_', ''), 1, 4);
  v_slug := v_base;

  if public._gp455a_partner_slug_taken(v_slug) then
    v_slug := left(v_base, 75) || '-' || v_suffix;
  end if;
  if public._gp455a_partner_slug_taken(v_slug) then
    v_slug := left(v_base, 67) || '-' || replace(v_partner_id, 'partner_', '');
  end if;
  if public._gp455a_partner_slug_taken(v_slug) then
    raise exception 'Could not allocate a unique partner slug';
  end if;

  update public.growth_partner_app_profiles
  set partner_public_id = v_partner_id, primary_link_slug = v_slug, updated_at = now()
  where id = p_profile_id;

  insert into public.growth_partner_tracking_links (profile_id, partner_public_id, slug, link_status, is_primary)
  values (p_profile_id, v_partner_id, v_slug, 'active', true)
  returning id into v_link_id;

  v_url := public._gp455a_build_partner_url(v_slug);

  perform public._gp455a_log_link(
    p_profile_id, 'link_provisioned',
    'Growth Partner tracking link provisioned automatically.',
    jsonb_build_object('partner_public_id', v_partner_id, 'slug', v_slug, 'partner_url', v_url)
  );

  return jsonb_build_object(
    'ok', true, 'profile_id', p_profile_id, 'partner_public_id', v_partner_id,
    'slug', v_slug, 'link_id', v_link_id, 'partner_url', v_url
  );
end;
$$;

create or replace function public.admin_regenerate_growth_partner_link(p_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.growth_partner_app_profiles;
  v_old_slug text;
  v_base text;
  v_new_slug text;
  v_partner_id text;
  v_link_id uuid;
  v_suffix text;
begin
  if not public.is_platform_admin() then
    raise exception 'Platform admin required';
  end if;

  select * into v_profile from public.growth_partner_app_profiles where id = p_profile_id;
  if v_profile.id is null then
    raise exception 'Profile not found';
  end if;

  v_old_slug := v_profile.primary_link_slug;
  v_partner_id := coalesce(v_profile.partner_public_id, public._gp455a_generate_partner_public_id());
  v_suffix := substr(replace(v_partner_id, 'partner_', ''), 1, 4);
  v_base := public._gp455a_slugify_partner_slug(v_profile.full_name);
  v_new_slug := left(v_base, 75) || '-' || v_suffix;

  if public._gp455a_partner_slug_taken(v_new_slug) then
    v_new_slug := left(v_base, 67) || '-' || replace(v_partner_id, 'partner_', '');
  end if;
  if public._gp455a_partner_slug_taken(v_new_slug) then
    raise exception 'Could not allocate a unique partner slug';
  end if;

  if v_old_slug is not null then
    insert into public.growth_partner_tracking_link_aliases (profile_id, alias_slug, target_link_id)
    select p_profile_id, v_old_slug, l.id from public.growth_partner_tracking_links l
    where l.profile_id = p_profile_id and l.is_primary = true
    on conflict (alias_slug) do nothing;
  end if;

  update public.growth_partner_tracking_links set is_primary = false where profile_id = p_profile_id;

  insert into public.growth_partner_tracking_links (profile_id, partner_public_id, slug, link_status, is_primary)
  values (p_profile_id, v_partner_id, v_new_slug, 'active', true)
  returning id into v_link_id;

  update public.growth_partner_app_profiles
  set partner_public_id = v_partner_id, primary_link_slug = v_new_slug, updated_at = now()
  where id = p_profile_id;

  perform public._gp455a_log_link(
    p_profile_id, 'link_regenerated',
    'Platform admin regenerated partner link. Previous slug preserved as alias.',
    jsonb_build_object('old_slug', v_old_slug, 'new_slug', v_new_slug)
  );

  return jsonb_build_object(
    'ok', true, 'profile_id', p_profile_id, 'old_slug', v_old_slug,
    'slug', v_new_slug, 'partner_url', public._gp455a_build_partner_url(v_new_slug)
  );
end;
$$;
