-- CANDIDATE ONLY — do not apply without exact owner YES naming this file + SHA256.
-- Shared marketing publish/withdraw/list + asset metadata writers.
-- Depends: Y7 schema 20261130210000_shared_marketing_channels_core_v1.sql
-- Does NOT create Storage bucket. Does NOT flip APP flags. Does NOT email.
-- Does NOT claim external ad-network approval. Signed URL issuance remains follow-up
-- after owner YES for private bucket + storage policy.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw

begin;

do $preflight$
begin
  if to_regclass('public.shared_marketing_banner_packages') is null then
    raise exception 'dependency_missing_shared_marketing_banner_packages' using errcode = 'P0001';
  end if;
  if to_regclass('public.shared_marketing_banner_assets') is null then
    raise exception 'dependency_missing_shared_marketing_banner_assets' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_resolve_organization()') is null then
    raise exception 'dependency_missing__sp_branding_resolve_organization' using errcode = 'P0001';
  end if;
  if to_regprocedure('public._sp_branding_assert_write_actor(uuid)') is null then
    raise exception 'dependency_missing__sp_branding_assert_write_actor' using errcode = 'P0001';
  end if;
end
$preflight$;

create or replace function public._shared_marketing_assert_program_kind(p_kind text)
returns text
language plpgsql
immutable
as $function$
begin
  if p_kind not in ('tenant_commercial', 'growth_partners_csp', 'aipify_owned') then
    raise exception 'invalid_program_kind' using errcode = '22023';
  end if;
  return p_kind;
end;
$function$;

create or replace function public.upsert_shared_marketing_banner_package(
  p_program_kind text,
  p_program_id uuid,
  p_campaign_key text,
  p_title text,
  p_description text,
  p_default_locale text,
  p_product_key text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_kind text;
  v_campaign text;
  v_title text;
  v_desc text;
  v_locale text;
  v_row public.shared_marketing_banner_packages%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;
  if p_program_id is null then
    return jsonb_build_object('ok', false, 'reason', 'program_id_required');
  end if;

  v_kind := public._shared_marketing_assert_program_kind(trim(p_program_kind));
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  -- tenant_commercial packages must belong to the actor org; CSP/aipify_owned use same org assert for now
  if v_kind = 'tenant_commercial' then
    if not exists (
      select 1 from public.sales_partner_programs p
      where p.id = p_program_id
        and p.owner_tenant_id = v_org
        and p.kind = 'tenant_commercial'
        and p.active is true
    ) then
      return jsonb_build_object('ok', false, 'reason', 'program_not_found');
    end if;
  end if;

  v_campaign := left(trim(coalesce(p_campaign_key, '')), 64);
  v_title := left(trim(coalesce(p_title, '')), 200);
  v_desc := left(trim(coalesce(p_description, '')), 4000);
  v_locale := coalesce(nullif(trim(p_default_locale), ''), 'en');
  if v_campaign = '' or v_title = '' then
    return jsonb_build_object('ok', false, 'reason', 'campaign_and_title_required');
  end if;

  insert into public.shared_marketing_banner_packages (
    owner_tenant_id, program_kind, program_id, product_key, campaign_key,
    status, default_locale, title, description, version_no,
    created_by_auth_user_id, updated_by_auth_user_id
  ) values (
    v_org, v_kind, p_program_id, nullif(trim(coalesce(p_product_key, '')), ''), v_campaign,
    'draft', v_locale, v_title, v_desc, 1,
    auth.uid(), auth.uid()
  )
  on conflict (owner_tenant_id, program_kind, program_id, campaign_key, version_no)
  do update set
    title = excluded.title,
    description = excluded.description,
    default_locale = excluded.default_locale,
    product_key = excluded.product_key,
    updated_by_auth_user_id = auth.uid(),
    updated_at = now()
  returning * into v_row;

  insert into public.shared_marketing_package_history (
    package_id, owner_tenant_id, program_kind, action, actor_auth_user_id, snapshot
  ) values (
    v_row.id, v_org, v_kind, 'upsert_draft', auth.uid(),
    jsonb_build_object('title', v_row.title, 'version_no', v_row.version_no)
  );

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'package', jsonb_build_object(
      'id', v_row.id,
      'status', v_row.status,
      'campaign_key', v_row.campaign_key,
      'version_no', v_row.version_no,
      'title', v_row.title
    )
  );
end;
$function$;

create or replace function public.publish_shared_marketing_banner_package(
  p_package_id uuid,
  p_confirmation boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_row public.shared_marketing_banner_packages%rowtype;
  v_asset_count integer;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  select * into v_row
  from public.shared_marketing_banner_packages p
  where p.id = p_package_id
    and p.owner_tenant_id = v_org
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'package_not_found');
  end if;

  select count(*) into v_asset_count
  from public.shared_marketing_banner_assets a
  where a.package_id = v_row.id
    and a.owner_tenant_id = v_org;

  if coalesce(v_asset_count, 0) < 1 then
    return jsonb_build_object('ok', false, 'reason', 'assets_required');
  end if;

  update public.shared_marketing_banner_packages
  set status = 'published',
      published_at = now(),
      withdrawn_at = null,
      updated_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  insert into public.shared_marketing_package_history (
    package_id, owner_tenant_id, program_kind, action, actor_auth_user_id, snapshot
  ) values (
    v_row.id, v_org, v_row.program_kind, 'publish', auth.uid(),
    jsonb_build_object('version_no', v_row.version_no, 'asset_count', v_asset_count)
  );

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'package', jsonb_build_object(
      'id', v_row.id,
      'status', v_row.status,
      'published_at', v_row.published_at,
      'version_no', v_row.version_no
    )
  );
end;
$function$;

create or replace function public.withdraw_shared_marketing_banner_package(
  p_package_id uuid,
  p_confirmation boolean,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_row public.shared_marketing_banner_packages%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if coalesce(p_confirmation, false) is not true then
    return jsonb_build_object('ok', false, 'reason', 'confirmation_required');
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  update public.shared_marketing_banner_packages
  set status = 'withdrawn',
      withdrawn_at = now(),
      updated_by_auth_user_id = auth.uid(),
      updated_at = now()
  where id = p_package_id
    and owner_tenant_id = v_org
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'package_not_found');
  end if;

  insert into public.shared_marketing_package_history (
    package_id, owner_tenant_id, program_kind, action, actor_auth_user_id, snapshot
  ) values (
    v_row.id, v_org, v_row.program_kind, 'withdraw', auth.uid(),
    jsonb_build_object('version_no', v_row.version_no)
  );

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'package', jsonb_build_object('id', v_row.id, 'status', v_row.status, 'withdrawn_at', v_row.withdrawn_at)
  );
end;
$function$;

create or replace function public.list_shared_marketing_banner_packages(
  p_program_kind text,
  p_program_id uuid,
  p_include_drafts boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_kind text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_kind := public._shared_marketing_assert_program_kind(trim(p_program_kind));
  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  return jsonb_build_object(
    'ok', true,
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'campaign_key', p.campaign_key,
        'title', p.title,
        'status', p.status,
        'version_no', p.version_no,
        'published_at', p.published_at,
        'updated_at', p.updated_at
      ) order by p.updated_at desc)
      from public.shared_marketing_banner_packages p
      where p.owner_tenant_id = v_org
        and p.program_kind = v_kind
        and p.program_id = p_program_id
        and (coalesce(p_include_drafts, true) or p.status = 'published')
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.list_published_shared_marketing_packages_for_seller(
  p_program_kind text,
  p_program_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_kind text;
  v_membership uuid;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  v_kind := public._shared_marketing_assert_program_kind(trim(p_program_kind));
  v_org := public._sp_branding_resolve_organization();

  if v_kind = 'tenant_commercial' then
    select m.id into v_membership
    from public.sales_partner_program_memberships m
    join public.sales_partner_programs p on p.id = m.program_id
    where m.program_id = p_program_id
      and p.owner_tenant_id = v_org
      and p.kind = 'tenant_commercial'
      and m.seller_user_id = auth.uid()
      and m.role = 'seller'
      and m.status = 'active'
    limit 1;
    if v_membership is null then
      return jsonb_build_object('ok', false, 'reason', 'seller_not_active');
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'packages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'campaign_key', p.campaign_key,
        'title', p.title,
        'description', p.description,
        'version_no', p.version_no,
        'default_locale', p.default_locale,
        'published_at', p.published_at
      ) order by p.published_at desc)
      from public.shared_marketing_banner_packages p
      where p.owner_tenant_id = v_org
        and p.program_kind = v_kind
        and p.program_id = p_program_id
        and p.status = 'published'
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.register_shared_marketing_banner_asset(
  p_package_id uuid,
  p_format_key text,
  p_media_kind text,
  p_mime_type text,
  p_byte_size integer,
  p_width_px integer,
  p_height_px integer,
  p_storage_path text,
  p_channels text[],
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_org uuid;
  v_pkg public.shared_marketing_banner_packages%rowtype;
  v_row public.shared_marketing_banner_assets%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_idempotency_key, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'idempotency_required');
  end if;

  v_org := public._sp_branding_resolve_organization();
  perform public._sp_branding_assert_write_actor(v_org);

  select * into v_pkg
  from public.shared_marketing_banner_packages p
  where p.id = p_package_id
    and p.owner_tenant_id = v_org
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'package_not_found');
  end if;
  if v_pkg.status = 'published' then
    return jsonb_build_object('ok', false, 'reason', 'package_locked_published');
  end if;

  if not exists (
    select 1 from public.shared_marketing_format_registry f where f.format_key = p_format_key and f.active
  ) then
    return jsonb_build_object('ok', false, 'reason', 'unknown_format');
  end if;
  if p_media_kind not in ('still_image', 'video') then
    return jsonb_build_object('ok', false, 'reason', 'invalid_media_kind');
  end if;
  if nullif(trim(coalesce(p_storage_path, '')), '') is null then
    return jsonb_build_object('ok', false, 'reason', 'storage_path_required');
  end if;

  insert into public.shared_marketing_banner_assets (
    package_id, owner_tenant_id, program_kind, format_key, media_kind,
    mime_type, byte_size, width_px, height_px, storage_path, channels
  ) values (
    v_pkg.id, v_org, v_pkg.program_kind, p_format_key, p_media_kind,
    p_mime_type, p_byte_size, p_width_px, p_height_px, trim(p_storage_path),
    coalesce(p_channels, '{}'::text[])
  )
  on conflict (package_id, format_key, storage_path) do update
    set mime_type = excluded.mime_type,
        byte_size = excluded.byte_size,
        width_px = excluded.width_px,
        height_px = excluded.height_px,
        channels = excluded.channels
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'persisted', true,
    'idempotency_key', trim(p_idempotency_key),
    'asset', jsonb_build_object(
      'id', v_row.id,
      'format_key', v_row.format_key,
      'storage_path', v_row.storage_path
    ),
    'notice', 'metadata_only_no_signed_url_until_storage_yes'
  );
end;
$function$;

revoke all on function public._shared_marketing_assert_program_kind(text) from public, anon, authenticated;
revoke all on function public.upsert_shared_marketing_banner_package(text, uuid, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.publish_shared_marketing_banner_package(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.withdraw_shared_marketing_banner_package(uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.list_shared_marketing_banner_packages(text, uuid, boolean) from public, anon, authenticated;
revoke all on function public.list_published_shared_marketing_packages_for_seller(text, uuid) from public, anon, authenticated;
revoke all on function public.register_shared_marketing_banner_asset(uuid, text, text, text, integer, integer, integer, text, text[], text) from public, anon, authenticated;

grant execute on function public.upsert_shared_marketing_banner_package(text, uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.publish_shared_marketing_banner_package(uuid, boolean, text) to authenticated;
grant execute on function public.withdraw_shared_marketing_banner_package(uuid, boolean, text) to authenticated;
grant execute on function public.list_shared_marketing_banner_packages(text, uuid, boolean) to authenticated;
grant execute on function public.list_published_shared_marketing_packages_for_seller(text, uuid) to authenticated;
grant execute on function public.register_shared_marketing_banner_asset(uuid, text, text, text, integer, integer, integer, text, text[], text) to authenticated;

commit;
