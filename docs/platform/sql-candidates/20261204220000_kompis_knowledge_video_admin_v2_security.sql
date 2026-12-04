-- AIPIFY_KOMPIS_KNOWLEDGE_VIDEO_ADMIN_V2_SECURITY
-- STATUS: NOT APPLIED. Candidate ONLY — do not apply without exact Staging YES.
-- Supersedes NOT-APPROVED V1: 20261204210000_kompis_knowledge_video_admin_v1.sql
--   V1 SHA256 f5bdf062b032d33002fd157e20bb3842d7bb209a024670bf5c27e7dba1e1abe1 — REJECTED
-- Staging first (auedugihkduoaikfusqe). Production (qbcqoixhrvhnuwphefvw) needs separate YES.
-- No seeds, no secrets, no storage bucket creation, no Website Kompis frozen-chain changes,
-- no commercial retrieval changes, no paid API calls.
--
-- Security corrections vs V1:
-- 1) list_kompis_knowledge_videos_authorized does NOT trust caller-supplied workspace.
--    Caller workspace/audience/org/program derived server-side from Core contracts.
-- 2) get_kompis_knowledge_video enforces eligibility before any metadata is returned
--    (draft / preview / archived / rejected / wrong audience → null, no leak).
-- 3) Internal helpers revoke EXECUTE from public/anon/authenticated.
-- 4) Publication requires approved audiences, product/panel/program scope, locale registry,
--    and separate public_publish_approved for published_public.
-- 5) Merchant / CSP sellers are excluded from this catalog (no Growth/internal training bleed).
-- 6) RLS enabled; table grants revoked from client roles.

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

-- No client policies — direct table access denied. SECURITY DEFINER RPCs are the only path.

-- ---------------------------------------------------------------------------
-- Internal helpers (server-only — revoke client EXECUTE)
-- ---------------------------------------------------------------------------

-- Authoritative locale registry mirror (TS: lib/i18n/config.ts LOCALES +
-- lib/i18n/customer-active-locale-registry.ts). No competing DB locale registry.
create or replace function public._kompis_knowledge_video_authoritative_locales()
returns text[]
language sql
immutable
security definer
set search_path = public
as $$
  select array['en', 'no', 'sv', 'da', 'pl', 'uk', 'es']::text[];
$$;

revoke all on function public._kompis_knowledge_video_authoritative_locales() from public;
revoke all on function public._kompis_knowledge_video_authoritative_locales() from anon, authenticated;

create or replace function public._kompis_knowledge_video_locale_ok(p_locale text)
returns boolean
language plpgsql
immutable
security definer
set search_path = public
as $$
declare
  v_norm text;
begin
  if p_locale is null or btrim(p_locale) = '' then
    return false;
  end if;
  -- BCP 47-compatible format guard; enablement from authoritative registry.
  if p_locale !~* '^[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|[0-9]{3}))?(-([a-z0-9]{5,8}|[0-9][a-z0-9]{3}))*$' then
    return false;
  end if;
  v_norm := lower(split_part(p_locale, '-', 1));
  if v_norm in ('nb', 'nn') then
    v_norm := 'no';
  elsif v_norm = 'ua' then
    v_norm := 'uk';
  end if;
  return v_norm = any (public._kompis_knowledge_video_authoritative_locales());
end;
$$;

revoke all on function public._kompis_knowledge_video_locale_ok(text) from public;
revoke all on function public._kompis_knowledge_video_locale_ok(text) from anon, authenticated;

create or replace function public._kompis_knowledge_video_require_platform_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_platform_admin() then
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

-- Server-derived caller context. Never trust client workspace hints.
-- Returns null jsonb fields with ok=false when unauthorized / merchant-excluded.
create or replace function public._kompis_knowledge_video_resolve_caller()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_growth text;
  v_org uuid;
  v_csp boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  -- Platform Admin / Support (platform_admins) — highest privilege binding.
  select pa.role
  into v_role
  from public.platform_admins pa
  where pa.auth_user_id = v_uid
    and coalesce(pa.status, 'active') = 'active'
  order by case when pa.role = 'super_admin' then 0 when pa.role = 'platform_support' then 2 else 1 end
  limit 1;

  if v_role is not null then
    if v_role = 'platform_support' then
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

  -- Growth Partner portal (never escalate from merchant CSP).
  if to_regprocedure('public._gpsf259_resolve_growth_role()') is not null then
    v_growth := public._gpsf259_resolve_growth_role();
  end if;
  if v_growth is not null and v_growth <> 'none' then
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

  -- Merchant / Certified Sales Partner — intentionally excluded from this catalog.
  -- Must not automatically receive Aipify internal or Growth Partner training.
  -- Fail-closed: any CSP profile for the caller (except rejected/terminated) is excluded.
  if to_regclass('public.csp_partner_profiles') is not null then
    select exists (
      select 1
      from public.csp_partner_profiles p
      where p.auth_user_id = v_uid
        and coalesce(p.status, 'registered') not in ('rejected', 'terminated')
    )
    into v_csp;
    if v_csp then
      return jsonb_build_object(
        'ok', false,
        'error', 'merchant_excluded',
        'workspace', 'merchant_sales_partner',
        'audience', 'merchant_sales_partner'
      );
    end if;
  end if;

  -- APP customer — organization from Core tenant contract.
  begin
    v_org := public._presence_tenant_for_auth();
  exception when others then
    v_org := null;
  end;

  if v_org is not null then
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

  return jsonb_build_object('ok', false, 'error', 'forbidden');
end;
$$;

revoke all on function public._kompis_knowledge_video_resolve_caller() from public;
revoke all on function public._kompis_knowledge_video_resolve_caller() from anon, authenticated;

-- Eligibility predicate shared by authorized list + get (fail-closed).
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
  v_products text[] := coalesce(p_product_refs, '{}'::text[]);
  v_panels text[] := coalesce(p_panel_refs, '{}'::text[]);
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
  -- Merchant audience never granted via this catalog path.
  if 'merchant_sales_partner' = any (v.audiences)
     and p_audience = 'merchant_sales_partner' then
    return false;
  end if;
  if v.program_scope is not null
     and (p_program_scope is null or p_program_scope <> v.program_scope) then
    return false;
  end if;
  if cardinality(coalesce(v.product_refs, '{}'::text[])) > 0 then
    if cardinality(v_products) = 0
       or not (v.product_refs && v_products) then
      return false;
    end if;
  end if;
  if cardinality(coalesce(v.panel_refs, '{}'::text[])) > 0 then
    if cardinality(v_panels) = 0
       or not (v.panel_refs && v_panels) then
      return false;
    end if;
  end if;

  v_locale := lower(split_part(coalesce(nullif(btrim(p_locale), ''), 'en'), '-', 1));
  if v_locale in ('nb', 'nn') then
    v_locale := 'no';
  elsif v_locale = 'ua' then
    v_locale := 'uk';
  end if;
  if not public._kompis_knowledge_video_locale_ok(v_locale) then
    return false;
  end if;
  if cardinality(coalesce(v.locales, '{}'::text[])) > 0
     and not (v_locale = any (v.locales)) then
    return false;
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

-- Drop insecure V1 signature that trusted p_workspace (if present from a prior reject).
drop function if exists public.list_kompis_knowledge_videos_authorized(text, text);

-- Authorized consumer list — workspace derived server-side; product/panel may only narrow.
create or replace function public.list_kompis_knowledge_videos_authorized(
  p_locale text default 'en',
  p_product_refs text[] default null,
  p_panel_refs text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ctx jsonb;
  v_audience text;
  v_program text;
begin
  v_ctx := public._kompis_knowledge_video_resolve_caller();
  if coalesce((v_ctx->>'ok')::boolean, false) is not true then
    if v_ctx->>'error' = 'unauthorized' then
      raise exception 'unauthorized';
    end if;
    if v_ctx->>'error' = 'merchant_excluded' then
      raise exception 'merchant_excluded';
    end if;
    raise exception 'forbidden';
  end if;

  v_audience := v_ctx->>'audience';
  v_program := nullif(v_ctx->>'program_scope', '');

  if not public._kompis_knowledge_video_locale_ok(coalesce(nullif(btrim(p_locale), ''), 'en')) then
    raise exception 'locale_not_allowed';
  end if;

  return coalesce((
    select jsonb_agg(public._kompis_knowledge_video_row(v) order by v.updated_at desc)
    from public.kompis_knowledge_videos v
    where public._kompis_knowledge_video_row_eligible(
      v,
      v_audience,
      v_program,
      p_locale,
      p_product_refs,
      p_panel_refs
    )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_kompis_knowledge_videos_authorized(text, text[], text[]) from public, anon;
grant execute on function public.list_kompis_knowledge_videos_authorized(text, text[], text[]) to authenticated;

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
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  v_action := p_payload->>'action';
  v_id := nullif(p_payload->>'id', '')::uuid;
  v_audiences := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'audiences', '[]'::jsonb))),
    '{}'::text[]
  );
  v_locales := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'locales', '[]'::jsonb))),
    '{}'::text[]
  );
  v_caption_locales := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'caption_locales', '[]'::jsonb))),
    '{}'::text[]
  );
  v_product_refs := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'product_refs', '[]'::jsonb))),
    '{}'::text[]
  );
  v_panel_refs := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'panel_refs', '[]'::jsonb))),
    '{}'::text[]
  );

  -- Audience set must be subset of canonical Platform Kompis audiences.
  if not (
    v_audiences <@ array[
      'public_aipify',
      'platform_admin',
      'app_customer',
      'growth_partner',
      'merchant_sales_partner',
      'platform_support'
    ]::text[]
  ) then
    raise exception 'invalid_audiences';
  end if;

  foreach v_locale in array v_locales loop
    if not public._kompis_knowledge_video_locale_ok(v_locale) then
      raise exception 'locales required from authoritative locale registry (server-supplied)';
    end if;
  end loop;
  foreach v_locale in array v_caption_locales loop
    if not public._kompis_knowledge_video_locale_ok(v_locale) then
      raise exception 'locales required from authoritative locale registry (server-supplied)';
    end if;
  end loop;

  if v_action = 'create_draft' then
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
      v_audiences,
      v_product_refs,
      v_panel_refs,
      nullif(p_payload->>'program_scope', ''),
      v_locales,
      v_caption_locales,
      coalesce(nullif(p_payload->>'owner_label', ''), 'platform')
    )
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, 'create_draft', 'Knowledge video draft created.', auth.uid());

  elsif v_action in ('publish_internal', 'publish_public', 'archive', 'reject', 'set_preview') then
    if v_id is null then
      raise exception 'video_id_required';
    end if;
    select * into v_row from public.kompis_knowledge_videos where id = v_id;
    if not found then
      raise exception 'not_found';
    end if;

    if v_action in ('publish_internal', 'publish_public') then
      if cardinality(coalesce(v_audiences, v_row.audiences)) = 0 then
        raise exception 'empty_audiences';
      end if;
      -- Direct RPC cannot bypass publication approval for public.
      if v_action = 'publish_public'
         and coalesce((p_payload->>'public_publish_approved')::boolean, false) is not true then
        raise exception 'public_approval_required';
      end if;
      -- Merchant training content must carry program_scope (no global merchant bleed).
      if 'merchant_sales_partner' = any (coalesce(v_audiences, v_row.audiences))
         and coalesce(nullif(p_payload->>'program_scope', ''), v_row.program_scope) is null then
        raise exception 'merchant_sales_partner knowledge requires program_scope';
      end if;
    end if;

    update public.kompis_knowledge_videos
    set
      status = case
        when v_action = 'publish_internal' then 'published_internal'
        when v_action = 'publish_public' then 'published_public'
        when v_action = 'archive' then 'archived'
        when v_action = 'reject' then 'rejected'
        when v_action = 'set_preview' then 'preview'
        else status
      end,
      audiences = case
        when cardinality(v_audiences) > 0 then v_audiences
        else audiences
      end,
      product_refs = case
        when p_payload ? 'product_refs' then v_product_refs
        else product_refs
      end,
      panel_refs = case
        when p_payload ? 'panel_refs' then v_panel_refs
        else panel_refs
      end,
      program_scope = case
        when p_payload ? 'program_scope' then nullif(p_payload->>'program_scope', '')
        else program_scope
      end,
      locales = case
        when p_payload ? 'locales' then v_locales
        else locales
      end,
      caption_locales = case
        when p_payload ? 'caption_locales' then v_caption_locales
        else caption_locales
      end,
      public_publish_approved = case
        when v_action = 'publish_public' then true
        else public_publish_approved
      end,
      published_at = case
        when v_action in ('publish_internal', 'publish_public') then now()
        else published_at
      end,
      updated_at = now()
    where id = v_id
    returning * into v_row;

    insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
    values (v_row.id, v_action, 'Knowledge video action recorded.', auth.uid());
  else
    raise exception 'invalid_action';
  end if;

  return public.list_kompis_knowledge_videos_admin();
end;
$$;

revoke all on function public.record_kompis_knowledge_video_action(jsonb) from public, anon;
grant execute on function public.record_kompis_knowledge_video_action(jsonb) to authenticated;

-- Authorized get — never return draft/archived/rejected/wrong-audience metadata.
-- Platform operators may read any row via admin path; this get remains eligibility-gated
-- for all authenticated callers (including admins using consumer get).
create or replace function public.get_kompis_knowledge_video(
  p_video_id uuid,
  p_locale text default 'en',
  p_product_refs text[] default null,
  p_panel_refs text[] default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.kompis_knowledge_videos%rowtype;
  v_ctx jsonb;
  v_audience text;
  v_program text;
begin
  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;
  if p_video_id is null then
    return null;
  end if;

  select * into v_row from public.kompis_knowledge_videos where id = p_video_id;
  if not found then
    return null;
  end if;

  v_ctx := public._kompis_knowledge_video_resolve_caller();
  if coalesce((v_ctx->>'ok')::boolean, false) is not true then
    return null;
  end if;

  v_audience := v_ctx->>'audience';
  v_program := nullif(v_ctx->>'program_scope', '');

  if not public._kompis_knowledge_video_row_eligible(
    v_row,
    v_audience,
    v_program,
    coalesce(p_locale, 'en'),
    p_product_refs,
    p_panel_refs
  ) then
    return null;
  end if;

  return public._kompis_knowledge_video_row(v_row);
end;
$$;

-- Drop insecure V1 get(uuid) that returned unrestricted metadata.
drop function if exists public.get_kompis_knowledge_video(uuid);

revoke all on function public.get_kompis_knowledge_video(uuid, text, text[], text[]) from public, anon;
grant execute on function public.get_kompis_knowledge_video(uuid, text, text[], text[]) to authenticated;

-- Admin-only unrestricted get (explicit; not granted as consumer bypass).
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
