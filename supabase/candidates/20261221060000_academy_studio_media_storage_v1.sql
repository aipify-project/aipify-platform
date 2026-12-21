-- CANDIDATE ONLY — not applied without an exact owner YES naming this pack.
-- Academy Studio chapter image storage V1.
-- Creates a private raster bucket. Does not upload files, seed content, or
-- change exam rules. Ordinary upload/read routes fail closed until this exists.

do $preflight$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise exception 'academy_studio_media_storage_requires_storage' using errcode = 'P0001';
  end if;
  if to_regclass('public.academy_studio_courses') is null then
    raise exception 'academy_studio_media_storage_requires_studio_courses' using errcode = 'P0001';
  end if;
end
$preflight$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'academy-studio-media',
  'academy-studio-media',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']::text[];

-- Direct browser Storage access stays closed. APP routes use the service role
-- after Studio or learner authorization.
drop policy if exists academy_studio_media_select_authenticated on storage.objects;
drop policy if exists academy_studio_media_insert_authenticated on storage.objects;
drop policy if exists academy_studio_media_update_authenticated on storage.objects;
drop policy if exists academy_studio_media_delete_authenticated on storage.objects;

select 'PREPARED_ONLY_academy_studio_media_storage_v1' as candidate_status;
