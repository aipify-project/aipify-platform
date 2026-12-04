-- PREPARED_ONLY — do not apply in any environment without separate owner YES.
-- Agent 5 — Kompis Knowledge Video Private Storage Executable V1
--
-- PURPOSE
-- Create private Storage bucket + RLS policies for knowledge video MP4 binaries.
-- Signed URL mint stays blocked in APP until this YES is applied AND operators
-- enable mint after authz (signed-playback currently returns mintPendingStorageYes).
--
-- DEPENDENCIES
-- storage.buckets, storage.objects, public.is_platform_admin()
-- Prefer applying AFTER Kompis Knowledge Video V3.1 schema on the target environment.
--
-- SECURITY
-- - Private bucket (public = false)
-- - Path prefix: videos/{uuid}/{version}/{safe}.mp4
-- - Writes: platform admin only
-- - Reads for signed mint: service role after APP audience authz (no anon/public policy)
-- - No client delete; no service_role to browser
-- - MIME allowlist: video/mp4; size ≤ 209715200 (200 MiB)
--
-- OUT OF SCOPE until separate YES
-- Production apply
-- Physical object delete
-- External CDN / public YouTube publish

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'kompis-knowledge-videos',
  'kompis-knowledge-videos',
  false,
  209715200, -- 200 MiB
  array['video/mp4']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Deny-by-default: revoke broad access; policies below are the only path.
drop policy if exists kompis_knowledge_videos_admin_select on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_insert on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_update on storage.objects;
drop policy if exists kompis_knowledge_videos_admin_delete on storage.objects;
drop policy if exists kompis_knowledge_videos_anon_select on storage.objects;
drop policy if exists kompis_knowledge_videos_public_select on storage.objects;

create policy kompis_knowledge_videos_admin_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'kompis-knowledge-videos'
    and public.is_platform_admin()
  );

create policy kompis_knowledge_videos_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'kompis-knowledge-videos'
    and public.is_platform_admin()
    and name ~ '^videos/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,64}/[A-Za-z0-9._-]{1,128}\.mp4$'
    and lower(name) !~ '\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$'
  );

create policy kompis_knowledge_videos_admin_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'kompis-knowledge-videos'
    and public.is_platform_admin()
  )
  with check (
    bucket_id = 'kompis-knowledge-videos'
    and public.is_platform_admin()
    and name ~ '^videos/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,64}/[A-Za-z0-9._-]{1,128}\.mp4$'
    and lower(name) !~ '\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$'
  );

-- Explicitly no delete policy for authenticated — archive via Core row status;
-- objects retained until a separate physical-delete YES.
-- Explicitly no anon / public select policies.

comment on policy kompis_knowledge_videos_admin_insert on storage.objects is
  'Kompis knowledge videos private bucket write — platform admin only; path + mp4 gates.';

-- Optional path registration helper (service_role / security definer admin only).
-- Does not mint URLs; only validates path format for Core row updates.
create or replace function public.register_kompis_knowledge_video_storage_path(
  p_video_id uuid,
  p_storage_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.kompis_knowledge_videos;
begin
  perform public._kompis_knowledge_video_require_platform_admin();
  if p_video_id is null then
    raise exception 'video_id_required';
  end if;
  if p_storage_path is null
     or p_storage_path !~ '^videos/[a-zA-Z0-9/_-]{8,240}\.mp4$' then
    raise exception 'invalid_storage_path';
  end if;
  update public.kompis_knowledge_videos
  set
    storage_path = p_storage_path,
    source = 'upload_mp4',
    youtube_video_id = null,
    updated_at = now()
  where id = p_video_id
  returning * into v_row;
  if not found then
    raise exception 'video_not_found';
  end if;
  insert into public.kompis_knowledge_video_audit (video_id, event_type, summary, actor_user_id)
  values (
    p_video_id,
    'register_storage_path',
    'Private MP4 storage path registered.',
    auth.uid()
  );
  return public._kompis_knowledge_video_row(v_row);
end;
$$;

revoke all on function public.register_kompis_knowledge_video_storage_path(uuid, text)
  from public;
revoke all on function public.register_kompis_knowledge_video_storage_path(uuid, text)
  from anon, authenticated;
grant execute on function public.register_kompis_knowledge_video_storage_path(uuid, text)
  to authenticated;
