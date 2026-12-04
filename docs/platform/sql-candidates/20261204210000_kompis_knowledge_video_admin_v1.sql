-- AIPIFY_KOMPIS_KNOWLEDGE_EVOLUTION_VIDEO_CUSTOMER_ENABLEMENT_V1
-- Candidate ONLY — do not apply without exact owner YES.
-- Staging first (auedugihkduoaikfusqe). Production (qbcqoixhrvhnuwphefvw) needs separate YES.
-- No seeds, no secrets, no Website Kompis frozen-chain changes, no commercial retrieval changes.

begin;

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

revoke all on function public._kompis_knowledge_video_require_platform_admin() from public, anon, authenticated;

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

revoke all on function public._kompis_knowledge_video_row(public.kompis_knowledge_videos) from public, anon, authenticated;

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

create or replace function public.list_kompis_knowledge_videos_authorized(
  p_workspace text,
  p_locale text default 'en'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_audience text;
begin
  -- Authorization remains server-side. Merchant sales partner is intentionally excluded here.
  if p_workspace = 'app' then
    v_audience := 'app_customer';
  elsif p_workspace = 'growth_partner' then
    v_audience := 'growth_partner';
  elsif p_workspace = 'platform' then
    v_audience := 'platform_admin';
  elsif p_workspace = 'support' then
    v_audience := 'platform_support';
  else
    raise exception 'workspace_not_allowed';
  end if;

  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;

  return coalesce((
    select jsonb_agg(public._kompis_knowledge_video_row(v) order by v.updated_at desc)
    from public.kompis_knowledge_videos v
    where v.status in ('published_internal', 'published_public')
      and cardinality(coalesce(v.audiences, '{}'::text[])) > 0
      and v_audience = any (v.audiences)
      and (
        v.status <> 'published_public'
        or v.public_publish_approved = true
      )
      and (
        cardinality(coalesce(v.locales, '{}'::text[])) = 0
        or p_locale = any (v.locales)
      )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_kompis_knowledge_videos_authorized(text, text) from public, anon;
grant execute on function public.list_kompis_knowledge_videos_authorized(text, text) to authenticated;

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
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  v_action := p_payload->>'action';
  v_id := nullif(p_payload->>'id', '')::uuid;
  v_audiences := coalesce(
    array(select jsonb_array_elements_text(coalesce(p_payload->'audiences', '[]'::jsonb))),
    '{}'::text[]
  );

  if v_action = 'create_draft' then
    insert into public.kompis_knowledge_videos (
      title, description, status, source, youtube_video_id, storage_path,
      audiences, product_refs, panel_refs, owner_label
    ) values (
      trim(p_payload->>'title'),
      coalesce(p_payload->>'description', ''),
      'draft',
      p_payload->>'source',
      nullif(p_payload->>'youtube_video_id', ''),
      nullif(p_payload->>'storage_path', ''),
      v_audiences,
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'product_refs', '[]'::jsonb))), '{}'::text[]),
      coalesce(array(select jsonb_array_elements_text(coalesce(p_payload->'panel_refs', '[]'::jsonb))), '{}'::text[]),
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

    if v_action in ('publish_internal', 'publish_public') and cardinality(coalesce(v_audiences, v_row.audiences)) = 0 then
      raise exception 'empty_audiences';
    end if;
    if v_action = 'publish_public' and coalesce((p_payload->>'public_publish_approved')::boolean, false) is not true then
      raise exception 'public_approval_required';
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

create or replace function public.get_kompis_knowledge_video(p_video_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.kompis_knowledge_videos%rowtype;
begin
  if auth.uid() is null then
    raise exception 'unauthorized';
  end if;
  select * into v_row from public.kompis_knowledge_videos where id = p_video_id;
  if not found then
    return null;
  end if;
  -- Row returned only for subsequent server-side eligibility checks.
  return public._kompis_knowledge_video_row(v_row);
end;
$$;

revoke all on function public.get_kompis_knowledge_video(uuid) from public, anon;
grant execute on function public.get_kompis_knowledge_video(uuid) to authenticated;

-- Private storage bucket note: create via Storage dashboard / separate storage YES.
-- Bucket name: kompis-knowledge-videos (private). No public policies.

commit;
