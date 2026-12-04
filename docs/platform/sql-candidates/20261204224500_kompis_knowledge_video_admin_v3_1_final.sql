-- AIPIFY_KOMPIS_KNOWLEDGE_VIDEO_ADMIN_V3_1_FINAL
-- STATUS: NOT APPLIED. Candidate ONLY — do not apply without exact Staging YES.
-- Supersedes NOT-APPROVED V3: 20261204223000_kompis_knowledge_video_admin_v3_final.sql
--   V3 commit f3bb4f36f975ee5017226b2c5e654839d42b7eed — REJECTED for apply
-- Also supersedes NOT-APPROVED V2 commit c10f07a00 / V1 SHA f5bdf062…
-- Staging first (auedugihkduoaikfusqe). Production (qbcqoixhrvhnuwphefvw) needs separate YES.
-- No seeds, no secrets, no storage bucket creation, no Website Kompis frozen-chain changes,
-- no commercial retrieval changes, no paid API calls.
--
-- Targeted corrections vs V3 (no architecture redesign):
-- 1) FAQ V3 service_role-only internal retrieval (_kompis_knowledge_video_filter_internal).
-- 2) Revoke authenticated EXECUTE on consumer list/get RPCs; drop client-callable names.
-- 3) Server derives scope via resolvePlatformKompisAskAccess before service_role RPC —
--    never trust raw client product/panel/workspace on authenticated RPCs.
-- 4) Mutations reuse _kel278_require_platform_admin + canonical roles
--    (super_admin|platform_support, active) — not "any active platform_admins row".
-- 5) Invalidate public_publish_approved on ANY security-relevant targeting change
--    (including approved draft/preview before publication).
-- 6) Executable Staging authorization probes (not regex-only).
--
-- Locale contract (FAQ V3 / Language Center) unchanged:
--   SQL validates BCP 47 format only. Server validates active language registry.

begin;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.kompis_knowledge_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  status text not null default 'draft'
    check (status in ('draft', 'preview', 'published_internal', 'published_public', 'archived', 'rejected')),
  source text not null
    check (source in ('upload_mp4', 'youtube_id')),
  youtube_video_id text
    check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  storage_path text
    check (storage_path is null or storage_path ~ '^videos/[a-zA-Z0-9/_-]{8,240}\.mp4$'),
  thumbnail_url text,
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  audiences text[] not null default '{}'::text[],
  product_refs text[] not null default '{}'::text[],
  panel_refs text[] not null default '{}'::text[],
  program_scope text,
  locales text[] not null default '{}'::text[],
  caption_locales text[] not null default '{}'::text[],
  version_label text not null default '1',
  owner_label text not null default 'platform',
  public_publish_approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint kompis_knowledge_videos_source_payload_chk check (
    (source = 'youtube_id' and youtube_video_id is not null and storage_path is null)
    or (source = 'upload_mp4' and storage_path is not null)
  ),
  constraint kompis_knowledge_videos_audiences_chk check (
    audiences <@ array[
      'public_aipify',
      'platform_admin',
      'app_customer',
      'growth_partner',
      'merchant_sales_partner',
      'platform_support'
    ]::text[]
  )
);

-- BCP 47-compatible format guard on stored locale tags (enablement stays in TS registry).
-- No hardcoded language list. No competing aipify_locale_registry.
alter table public.kompis_knowledge_videos
  drop constraint if exists kompis_knowledge_videos_locales_format_chk;

-- Array elements validated at write time via _kompis_knowledge_video_locale_format_ok.

create index if not exists kompis_knowledge_videos_status_idx
  on public.kompis_knowledge_videos (status, updated_at desc);
create index if not exists kompis_knowledge_videos_audiences_gin
  on public.kompis_knowledge_videos using gin (audiences);

create table if not exists public.kompis_knowledge_video_audit (
  id uuid primary key default gen_random_uuid(),
  video_id uuid references public.kompis_knowledge_videos(id) on delete set null,
  event_type text not null,
  summary text not null,
  actor_user_id uuid,
  created_at timestamptz not null default now()
);

revoke all on table public.kompis_knowledge_videos from public, anon, authenticated;
revoke all on table public.kompis_knowledge_video_audit from public, anon, authenticated;

alter table public.kompis_knowledge_videos enable row level security;
alter table public.kompis_knowledge_video_audit enable row level security;

-- ---------------------------------------------------------------------------
-- Internal helpers (server-only — revoke client EXECUTE)
-- ---------------------------------------------------------------------------

-- FAQ V3 locale pattern: format guard only. Authoritative enablement is server-supplied.
create or replace function public._kompis_knowledge_video_locale_format_ok(p_locale text)
returns boolean
language plpgsql
immutable
security definer
set search_path = public
as $$
begin
  if p_locale is null or btrim(p_locale) = '' then
    return false;
  end if;
  -- BCP 47-compatible format guard (2–3 letter language, optional script, region, variants).
  return p_locale ~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$';
end;
$$;

revoke all on function public._kompis_knowledge_video_locale_format_ok(text) from public;
revoke all on function public._kompis_knowledge_video_locale_format_ok(text) from anon, authenticated;

-- Drop V2 competing hardcoded locale registry helper if present.
drop function if exists public._kompis_knowledge_video_authoritative_locales();
drop function if exists public._kompis_knowledge_video_locale_ok(text);

create or replace function public._kompis_knowledge_video_require_platform_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Reuse Knowledge Evolution / FAQ V3 canonical gate (not a parallel permission model).
  perform public._kel278_require_platform_admin();
  -- Canonical platform roles (lib/tenant/get-platform-profile.ts) + active status.
  -- Do not grant mutation rights solely from an active platform_admins row of any role.
  if not exists (
    select 1
    from public.platform_admins pa
    where pa.auth_user_id = auth.uid()
      and coalesce(pa.status, 'active') = 'active'
      and pa.role in ('super_admin', 'platform_support')
  ) then
    raise exception 'forbidden';
  end if;
end;
$$;

revoke all on function public._kompis_knowledge_video_require_platform_admin() from public;
revoke all on function public._kompis_knowledge_video_require_platform_admin() from anon, authenticated;

create or replace function public._kompis_knowledge_video_row(v public.kompis_knowledge_videos)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', v.id,
    'title', v.title,
    'description', v.description,
    'status', v.status,
    'source', v.source,
    'youtube_video_id', v.youtube_video_id,
    'storage_path', v.storage_path,
    'thumbnail_url', v.thumbnail_url,
    'duration_seconds', v.duration_seconds,
    'audiences', to_jsonb(coalesce(v.audiences, '{}'::text[])),
    'product_refs', to_jsonb(coalesce(v.product_refs, '{}'::text[])),
    'panel_refs', to_jsonb(coalesce(v.panel_refs, '{}'::text[])),
    'program_scope', v.program_scope,
    'locales', to_jsonb(coalesce(v.locales, '{}'::text[])),
    'caption_locales', to_jsonb(coalesce(v.caption_locales, '{}'::text[])),
    'version_label', v.version_label,
    'owner_label', v.owner_label,
    'public_publish_approved', v.public_publish_approved,
    'updated_at', v.updated_at,
    'published_at', v.published_at
  );
$$;

revoke all on function public._kompis_knowledge_video_row(public.kompis_knowledge_videos) from public;
revoke all on function public._kompis_knowledge_video_row(public.kompis_knowledge_videos) from anon, authenticated;

-- Consumer projection: never leak private YouTube IDs as public playback metadata.
create or replace function public._kompis_knowledge_video_row_consumer(v public.kompis_knowledge_videos)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', v.id,
    'title', v.title,
    'description', v.description,
    'status', v.status,
    'source', v.source,
    'youtube_video_id', case
      when v.status = 'published_public' and v.public_publish_approved is true then v.youtube_video_id
      else null
    end,
    'storage_path', case
      when v.source = 'upload_mp4' then v.storage_path
      else null
    end,
    'thumbnail_url', v.thumbnail_url,
    'duration_seconds', v.duration_seconds,
    'audiences', to_jsonb(coalesce(v.audiences, '{}'::text[])),
    'product_refs', to_jsonb(coalesce(v.product_refs, '{}'::text[])),
    'panel_refs', to_jsonb(coalesce(v.panel_refs, '{}'::text[])),
    'program_scope', v.program_scope,
    'locales', to_jsonb(coalesce(v.locales, '{}'::text[])),
    'caption_locales', to_jsonb(coalesce(v.caption_locales, '{}'::text[])),
    'version_label', v.version_label,
    'owner_label', v.owner_label,
    'public_publish_approved', v.public_publish_approved,
    'updated_at', v.updated_at,
    'published_at', v.published_at
  );
$$;

revoke all on function public._kompis_knowledge_video_row_consumer(public.kompis_knowledge_videos) from public;
revoke all on function public._kompis_knowledge_video_row_consumer(public.kompis_knowledge_videos) from anon, authenticated;

-- Mirrors resolvePlatformKompisAskAccess: evaluate requested workspace against Core memberships.
-- Does not invent an independent role hierarchy. Dual membership uses the requested active workspace.
create or replace function public._kompis_knowledge_video_resolve_caller(
  p_requested_workspace text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req text := nullif(btrim(coalesce(p_requested_workspace, '')), '');
  v_role text;
  v_growth text;
  v_org uuid;
  v_csp boolean := false;
  v_has_platform boolean := false;
  v_has_growth boolean := false;
  v_has_app boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  -- Active platform_admins only (suspended denied via status contract).
  select pa.role
  into v_role
  from public.platform_admins pa
  where pa.auth_user_id = v_uid
    and coalesce(pa.status, 'active') = 'active'
  order by case when pa.role = 'super_admin' then 0 when pa.role = 'platform_support' then 2 else 1 end
  limit 1;
  v_has_platform := v_role is not null;

  if to_regprocedure('public._gpsf259_resolve_growth_role()') is not null then
    v_growth := public._gpsf259_resolve_growth_role();
  end if;
  -- Growth helper already requires member_status = 'active' and excludes suspended members.
  v_has_growth := v_growth is not null and v_growth <> 'none';

  begin
    v_org := public._presence_tenant_for_auth();
  exception when others then
    v_org := null;
  end;
  v_has_app := v_org is not null;

  if to_regclass('public.csp_partner_profiles') is not null then
    select exists (
      select 1
      from public.csp_partner_profiles p
      where p.auth_user_id = v_uid
        and coalesce(p.status, 'registered') not in ('rejected', 'terminated')
    )
    into v_csp;
  end if;

  -- Merchant / CSP — excluded from this catalog (no Growth/internal training bleed).
  if v_csp and (v_req is null or v_req in ('merchant_sales_partner', 'growth_partner'))
     and not v_has_platform then
    return jsonb_build_object(
      'ok', false,
      'error', 'merchant_excluded',
      'workspace', 'merchant_sales_partner',
      'audience', 'merchant_sales_partner'
    );
  end if;

  -- Dual membership: honor requested workspace only if Core membership authorizes it.
  if v_req in ('platform', 'support') then
    if not v_has_platform then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    if v_role = 'platform_support' then
      -- Support cannot escalate to platform aggregates.
      return jsonb_build_object(
        'ok', true,
        'workspace', 'support',
        'audience', 'platform_support',
        'organization_id', null,
        'program_scope', null,
        'role', v_role,
        'is_platform_operator', true
      );
    end if;
    if v_req = 'support' then
      return jsonb_build_object(
        'ok', true,
        'workspace', 'support',
        'audience', 'platform_support',
        'organization_id', null,
        'program_scope', null,
        'role', v_role,
        'is_platform_operator', true
      );
    end if;
    return jsonb_build_object(
      'ok', true,
      'workspace', 'platform',
      'audience', 'platform_admin',
      'organization_id', null,
      'program_scope', null,
      'role', v_role,
      'is_platform_operator', true
    );
  end if;

  if v_req = 'growth_partner' then
    if not v_has_growth then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    return jsonb_build_object(
      'ok', true,
      'workspace', 'growth_partner',
      'audience', 'growth_partner',
      'organization_id', null,
      'program_scope', null,
      'role', v_growth,
      'is_platform_operator', false
    );
  end if;

  if v_req = 'app' then
    if not v_has_app then
      return jsonb_build_object('ok', false, 'error', 'forbidden');
    end if;
    return jsonb_build_object(
      'ok', true,
      'workspace', 'app',
      'audience', 'app_customer',
      'organization_id', v_org,
      'program_scope', null,
      'role', 'app_user',
      'is_platform_operator', false
    );
  end if;

  if v_req = 'merchant_sales_partner' then
    return jsonb_build_object('ok', false, 'error', 'merchant_excluded');
  end if;

  if v_req is not null then
    return jsonb_build_object('ok', false, 'error', 'workspace_not_allowed');
  end if;

  -- No workspace hint: bind only when exactly one non-merchant membership exists.
  -- Avoid independent privilege hierarchy / silent dual-membership escalation.
  if v_has_platform and not v_has_growth and not v_has_app then
    if v_role = 'platform_support' then
      return jsonb_build_object(
        'ok', true, 'workspace', 'support', 'audience', 'platform_support',
        'organization_id', null, 'program_scope', null, 'role', v_role, 'is_platform_operator', true
      );
    end if;
    return jsonb_build_object(
      'ok', true, 'workspace', 'platform', 'audience', 'platform_admin',
      'organization_id', null, 'program_scope', null, 'role', v_role, 'is_platform_operator', true
    );
  end if;
  if v_has_growth and not v_has_platform and not v_has_app then
    return jsonb_build_object(
      'ok', true, 'workspace', 'growth_partner', 'audience', 'growth_partner',
      'organization_id', null, 'program_scope', null, 'role', v_growth, 'is_platform_operator', false
    );
  end if;
  if v_has_app and not v_has_platform and not v_has_growth then
    return jsonb_build_object(
      'ok', true, 'workspace', 'app', 'audience', 'app_customer',
      'organization_id', v_org, 'program_scope', null, 'role', 'app_user', 'is_platform_operator', false
    );
  end if;

  if (
    (case when v_has_platform then 1 else 0 end)
    + (case when v_has_growth then 1 else 0 end)
    + (case when v_has_app then 1 else 0 end)
  ) > 1 then
    return jsonb_build_object('ok', false, 'error', 'workspace_required');
  end if;

  return jsonb_build_object('ok', false, 'error', 'forbidden');
end;
$$;

revoke all on function public._kompis_knowledge_video_resolve_caller(text) from public;
revoke all on function public._kompis_knowledge_video_resolve_caller(text) from anon, authenticated;
drop function if exists public._kompis_knowledge_video_resolve_caller();

-- Eligibility: product/panel only narrow. Explicit empty [] and omitted NULL both fail closed
-- when the video itself carries targeting refs (cannot forge broader access).
create or replace function public._kompis_knowledge_video_row_eligible(
  v public.kompis_knowledge_videos,
  p_audience text,
  p_program_scope text,
  p_locale text,
  p_product_refs text[],
  p_panel_refs text[]
)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_locale text;
begin
  if v.status not in ('published_internal', 'published_public') then
    return false;
  end if;
  if v.status = 'published_public' and coalesce(v.public_publish_approved, false) is not true then
    return false;
  end if;
  if cardinality(coalesce(v.audiences, '{}'::text[])) = 0 then
    return false;
  end if;
  if p_audience is null or not (p_audience = any (v.audiences)) then
    return false;
  end if;
  if 'merchant_sales_partner' = any (v.audiences) and p_audience = 'merchant_sales_partner' then
    return false;
  end if;
  if v.program_scope is not null
     and (p_program_scope is null or p_program_scope <> v.program_scope) then
    return false;
  end if;

  -- Targeted videos require overlapping server-authorized product/panel refs.
  -- NULL (omitted) and '{}' (explicit empty) both deny when video has targeting —
  -- forged refs that do not overlap also deny. Untargeted videos remain audience-gated.
  if cardinality(coalesce(v.product_refs, '{}'::text[])) > 0 then
    if p_product_refs is null
       or cardinality(p_product_refs) = 0
       or not (v.product_refs && p_product_refs) then
      return false;
    end if;
  end if;
  if cardinality(coalesce(v.panel_refs, '{}'::text[])) > 0 then
    if p_panel_refs is null
       or cardinality(p_panel_refs) = 0
       or not (v.panel_refs && p_panel_refs) then
      return false;
    end if;
  end if;

  v_locale := coalesce(nullif(btrim(p_locale), ''), 'en');
  if not public._kompis_knowledge_video_locale_format_ok(v_locale) then
    return false;
  end if;
  -- Language primary subtag match against stored locales (server registry owns enablement).
  v_locale := lower(split_part(v_locale, '-', 1));
  if v_locale in ('nb', 'nn') then
    v_locale := 'no';
  elsif v_locale = 'ua' then
    v_locale := 'uk';
  end if;
  if cardinality(coalesce(v.locales, '{}'::text[])) > 0 then
    if not exists (
      select 1
      from unnest(v.locales) as loc
      where lower(split_part(loc, '-', 1)) = v_locale
         or (v_locale = 'no' and lower(split_part(loc, '-', 1)) in ('nb', 'nn'))
         or (v_locale = 'uk' and lower(split_part(loc, '-', 1)) = 'ua')
    ) then
      return false;
    end if;
  end if;

  return true;
end;
$$;

revoke all on function public._kompis_knowledge_video_row_eligible(
  public.kompis_knowledge_videos, text, text, text, text[], text[]
) from public;
revoke all on function public._kompis_knowledge_video_row_eligible(
  public.kompis_knowledge_videos, text, text, text, text[], text[]
) from anon, authenticated;

create or replace function public._kompis_knowledge_video_assert_publishable(
  p_video_id uuid,
  p_require_public_approval boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.kompis_knowledge_videos%rowtype;
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  if p_video_id is null then
    raise exception 'video_id_required';
  end if;
  select * into v_row from public.kompis_knowledge_videos where id = p_video_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if cardinality(coalesce(v_row.audiences, '{}'::text[])) = 0 then
    raise exception 'empty_audiences';
  end if;
  if 'merchant_sales_partner' = any (v_row.audiences) and v_row.program_scope is null then
    raise exception 'merchant_sales_partner knowledge requires program_scope';
  end if;
  if p_require_public_approval and coalesce(v_row.public_publish_approved, false) is not true then
    raise exception 'public_approval_required';
  end if;
end;
$$;

revoke all on function public._kompis_knowledge_video_assert_publishable(uuid, boolean) from public;
revoke all on function public._kompis_knowledge_video_assert_publishable(uuid, boolean) from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------
create or replace function public.list_kompis_knowledge_videos_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  return coalesce((
    select jsonb_agg(public._kompis_knowledge_video_row(v) order by v.updated_at desc)
    from public.kompis_knowledge_videos v
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_kompis_knowledge_videos_admin() from public, anon;
grant execute on function public.list_kompis_knowledge_videos_admin() to authenticated;

-- Drop rejected client-callable consumer RPCs (V1–V3). Retrieval is service_role-only.
drop function if exists public.list_kompis_knowledge_videos_authorized(text, text);
drop function if exists public.list_kompis_knowledge_videos_authorized(text, text[], text[]);
drop function if exists public.list_kompis_knowledge_videos_authorized(text, text[], text[], text);

-- ---------------------------------------------------------------------------
-- Internal retrieval filter — FAQ V3 architecture (NOT callable by clients).
-- Callers must be server-side with already-derived scope from
-- resolvePlatformKompisAskAccess (never trust raw client product/panel/workspace).
-- ---------------------------------------------------------------------------
create or replace function public._kompis_knowledge_video_filter_internal(
  p_request_audiences text[],
  p_workspace text,
  p_program_scope text default null,
  p_allowed_product_refs text[] default '{}'::text[],
  p_allowed_panel_refs text[] default '{}'::text[],
  p_locale text default 'en',
  p_video_id uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_items jsonb := '[]'::jsonb;
  v_audience text;
begin
  -- Defense in depth: even internal callers cannot pass empty audiences.
  if p_request_audiences is null or cardinality(p_request_audiences) = 0 then
    return jsonb_build_object('items', '[]'::jsonb, 'denied_empty_request_audiences', true);
  end if;

  -- Merchant catalog path remains excluded (no Growth/internal training bleed).
  if p_workspace = 'merchant_sales_partner'
     or (
       cardinality(p_request_audiences) = 1
       and p_request_audiences[1] = 'merchant_sales_partner'
     ) then
    return jsonb_build_object('items', '[]'::jsonb, 'denied_merchant_excluded', true);
  end if;

  if not public._kompis_knowledge_video_locale_format_ok(coalesce(nullif(btrim(p_locale), ''), 'en')) then
    return jsonb_build_object('items', '[]'::jsonb, 'denied_locale_format', true);
  end if;

  -- Use primary request audience for eligibility (server-derived; product/panel only narrow).
  v_audience := p_request_audiences[1];

  select coalesce(jsonb_agg(public._kompis_knowledge_video_row_consumer(v) order by v.updated_at desc), '[]'::jsonb)
  into v_items
  from public.kompis_knowledge_videos v
  where (p_video_id is null or v.id = p_video_id)
    and v.audiences && p_request_audiences
    and public._kompis_knowledge_video_row_eligible(
      v,
      v_audience,
      p_program_scope,
      p_locale,
      p_allowed_product_refs,
      p_allowed_panel_refs
    );

  return jsonb_build_object('items', v_items);
end;
$$;

-- Hard deny client/direct calls (including PUBLIC default grants) — FAQ V3 pattern.
revoke all on function public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)
  from public;
revoke all on function public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)
  from anon, authenticated;
grant execute on function public._kompis_knowledge_video_filter_internal(text[], text, text, text[], text[], text, uuid)
  to service_role;

create or replace function public.record_kompis_knowledge_video_action(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_action text;
  v_id uuid;
  v_row public.kompis_knowledge_videos%rowtype;
  v_audiences text[];
  v_locales text[];
  v_caption_locales text[];
  v_product_refs text[];
  v_panel_refs text[];
  v_locale text;
  v_security_changed boolean := false;
  v_next_audiences text[];
  v_next_products text[];
  v_next_panels text[];
  v_next_program text;
  v_next_locales text[];
  v_next_captions text[];
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  v_action := p_payload->>'action';
  v_id := nullif(p_payload->>'id', '')::uuid;

  v_audiences := case
    when p_payload ? 'audiences' then
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'audiences', '[]'::jsonb))), '{}'::text[])
    else null
  end;
  v_locales := case
    when p_payload ? 'locales' then
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'locales', '[]'::jsonb))), '{}'::text[])
    else null
  end;
  v_caption_locales := case
    when p_payload ? 'caption_locales' then
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'caption_locales', '[]'::jsonb))), '{}'::text[])
    else null
  end;
  v_product_refs := case
    when p_payload ? 'product_refs' then
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'product_refs', '[]'::jsonb))), '{}'::text[])
    else null
  end;
  v_panel_refs := case
    when p_payload ? 'panel_refs' then
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'panel_refs', '[]'::jsonb))), '{}'::text[])
    else null
  end;

  if v_audiences is not null and not (
    v_audiences <@ array[
      'public_aipify', 'platform_admin', 'app_customer',
      'growth_partner', 'merchant_sales_partner', 'platform_support'
    ]::text[]
  ) then
    raise exception 'invalid_audiences';
  end if;

  if v_locales is not null then
    if cardinality(v_locales) = 0 then
      raise exception 'locales required from authoritative locale registry (server-supplied)';
    end if;
    foreach v_locale in array v_locales loop
      if not public._kompis_knowledge_video_locale_format_ok(v_locale) then
        raise exception 'locales required from authoritative locale registry (server-supplied)';
      end if;
    end loop;
  end if;
  if v_caption_locales is not null then
    foreach v_locale in array v_caption_locales loop
      if not public._kompis_knowledge_video_locale_format_ok(v_locale) then
        raise exception 'locales required from authoritative locale registry (server-supplied)';
      end if;
    end loop;
  end if;

  if v_action = 'create_draft' then
    if v_locales is null or cardinality(v_locales) = 0 then
      raise exception 'locales required from authoritative locale registry (server-supplied)';
    end if;
    insert into public.kompis_knowledge_videos (
      title, description, status, source, youtube_video_id, storage_path,
      audiences, product_refs, panel_refs, program_scope, locales, caption_locales, owner_label
    ) values (
      trim(p_payload->>'title'),
      coalesce(p_payload->>'description', ''),
      'draft',
      p_payload->>'source',
      nullif(p_payload->>'youtube_video_id', ''),
      nullif(p_payload->>'storage_path', ''),
      coalesce(v_audiences, '{}'::text[]),
      coalesce(v_product_refs, '{}'::text[]),
      coalesce(v_panel_refs, '{}'::text[]),
      nullif(p_payload->>'program_scope', ''),
      v_locales,
      coalesce(v_caption_locales, '{}'::text[]),
      coalesce(nullif(p_payload->>'owner_label', ''), 'platform')
    )
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, 'create_draft', 'Knowledge video draft created.', auth.uid());

  elsif v_action = 'update_targeting' then
    if v_id is null then
      raise exception 'video_id_required';
    end if;
    select * into v_row from public.kompis_knowledge_videos where id = v_id for update;
    if not found then
      raise exception 'not_found';
    end if;

    v_next_audiences := coalesce(v_audiences, v_row.audiences);
    v_next_products := coalesce(v_product_refs, v_row.product_refs);
    v_next_panels := coalesce(v_panel_refs, v_row.panel_refs);
    v_next_program := case
      when p_payload ? 'program_scope' then nullif(p_payload->>'program_scope', '')
      else v_row.program_scope
    end;
    v_next_locales := coalesce(v_locales, v_row.locales);
    v_next_captions := coalesce(v_caption_locales, v_row.caption_locales);

    if v_row.program_scope is not null and v_next_program is null then
      raise exception 'Cannot clear program_scope on scoped knowledge';
    end if;
    if 'merchant_sales_partner' = any (v_next_audiences) and v_next_program is null then
      raise exception 'merchant_sales_partner knowledge requires program_scope';
    end if;

    v_security_changed :=
      coalesce(v_next_audiences, '{}'::text[]) is distinct from coalesce(v_row.audiences, '{}'::text[])
      or coalesce(v_next_products, '{}'::text[]) is distinct from coalesce(v_row.product_refs, '{}'::text[])
      or coalesce(v_next_panels, '{}'::text[]) is distinct from coalesce(v_row.panel_refs, '{}'::text[])
      or v_next_program is distinct from v_row.program_scope
      or coalesce(v_next_locales, '{}'::text[]) is distinct from coalesce(v_row.locales, '{}'::text[]);

    update public.kompis_knowledge_videos
    set
      audiences = v_next_audiences,
      product_refs = v_next_products,
      panel_refs = v_next_panels,
      program_scope = v_next_program,
      locales = v_next_locales,
      caption_locales = v_next_captions,
      -- Published rows: force renewed review. Public approval cleared on ANY security change
      -- including approved draft/preview rows before publication.
      status = case
        when v_row.status in ('published_internal', 'published_public') and v_security_changed
          then 'preview'
        else status
      end,
      public_publish_approved = case
        when v_security_changed then false
        else public_publish_approved
      end,
      published_at = case
        when v_row.status in ('published_internal', 'published_public') and v_security_changed
          then null
        else published_at
      end,
      updated_at = now()
    where id = v_id
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, 'update_targeting', 'Knowledge video targeting updated.', auth.uid());

  elsif v_action = 'approve_public' then
    -- Authorized publication workflow step — caller boolean is never approval evidence.
    if v_id is null then
      raise exception 'video_id_required';
    end if;
    select * into v_row from public.kompis_knowledge_videos where id = v_id for update;
    if not found then
      raise exception 'not_found';
    end if;
    if cardinality(coalesce(v_row.audiences, '{}'::text[])) = 0 then
      raise exception 'empty_audiences';
    end if;
    update public.kompis_knowledge_videos
    set public_publish_approved = true, updated_at = now()
    where id = v_id
    returning * into v_row;
    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, 'approve_public', 'Public publication approved.', auth.uid());

  elsif v_action in ('publish_internal', 'publish_public') then
    if v_id is null then
      raise exception 'video_id_required';
    end if;
    perform public._kompis_knowledge_video_assert_publishable(
      v_id,
      p_require_public_approval => (v_action = 'publish_public')
    );
    -- Ignore any caller-supplied public_publish_approved payload flag (bypass denied).
    update public.kompis_knowledge_videos
    set
      status = case
        when v_action = 'publish_internal' then 'published_internal'
        else 'published_public'
      end,
      published_at = now(),
      updated_at = now()
    where id = v_id
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, v_action, 'Knowledge video published.', auth.uid());

  elsif v_action in ('archive', 'reject', 'set_preview') then
    -- Status-only transitions — never silently change audience or targeting metadata.
    if v_id is null then
      raise exception 'video_id_required';
    end if;
    select * into v_row from public.kompis_knowledge_videos where id = v_id for update;
    if not found then
      raise exception 'not_found';
    end if;
    update public.kompis_knowledge_videos
    set
      status = case
        when v_action = 'archive' then 'archived'
        when v_action = 'reject' then 'rejected'
        when v_action = 'set_preview' then 'preview'
        else status
      end,
      public_publish_approved = case
        when v_action in ('archive', 'reject') then false
        else public_publish_approved
      end,
      updated_at = now()
    where id = v_id
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, v_action, 'Knowledge video status updated.', auth.uid());
  else
    raise exception 'invalid_action';
  end if;

  return public.list_kompis_knowledge_videos_admin();
end;
$$;

revoke all on function public.record_kompis_knowledge_video_action(jsonb) from public, anon;
grant execute on function public.record_kompis_knowledge_video_action(jsonb) to authenticated;

-- Drop client-callable get variants. Single-video retrieval uses
-- _kompis_knowledge_video_filter_internal(..., p_video_id => id) via service_role.
drop function if exists public.get_kompis_knowledge_video(uuid);
drop function if exists public.get_kompis_knowledge_video(uuid, text, text[], text[]);
drop function if exists public.get_kompis_knowledge_video(uuid, text, text[], text[], text);

create or replace function public.get_kompis_knowledge_video_admin(p_video_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.kompis_knowledge_videos%rowtype;
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  if p_video_id is null then
    return null;
  end if;
  select * into v_row from public.kompis_knowledge_videos where id = p_video_id;
  if not found then
    return null;
  end if;
  return public._kompis_knowledge_video_row(v_row);
end;
$$;

revoke all on function public.get_kompis_knowledge_video_admin(uuid) from public, anon;
grant execute on function public.get_kompis_knowledge_video_admin(uuid) to authenticated;

-- Private storage bucket note: create via Storage dashboard / separate storage YES.
-- Bucket name: kompis-knowledge-videos (private). No public policies. Fail-closed until YES.

commit;
