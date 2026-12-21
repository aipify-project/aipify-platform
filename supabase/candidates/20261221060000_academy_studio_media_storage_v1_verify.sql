-- READONLY VERIFY for Academy Studio media storage V1.
select
  (exists (
    select 1 from storage.buckets
     where id = 'academy-studio-media'
       and public is false
       and file_size_limit = 2097152
  )) as private_bucket_present,
  (exists (
    select 1 from storage.buckets
     where id = 'academy-studio-media'
       and allowed_mime_types @> array['image/png', 'image/jpeg', 'image/webp']::text[]
       and not (allowed_mime_types @> array['image/svg+xml']::text[])
  )) as raster_mime_allowlist,
  (not exists (
    select 1 from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname like 'academy_studio_media_%authenticated'
  )) as no_direct_authenticated_storage_policy;
