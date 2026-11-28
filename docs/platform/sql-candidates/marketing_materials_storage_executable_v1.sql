-- PREPARED_ONLY — do not apply in any environment without separate owner YES.
-- Agent 4 — Marketing Materials Storage Executable V1
--
-- PURPOSE
-- Create private Storage bucket + RLS policies for marketing material binaries.
-- App gate MARKETING_MATERIALS_STORAGE_ACTIVATED stays false until separate YES.
--
-- DEPENDENCIES
-- storage.buckets, storage.objects, public.is_platform_admin()
-- Prefer applying AFTER marketing_materials_complete_master_v2 schema.
--
-- SECURITY
-- - Private bucket (public = false)
-- - Path prefix: marketing/{program_key}/{material_type}/{material_id}/{version}/{safe_filename}
-- - Writes: platform admin only (via storage policies + app signed-upload intent)
-- - Reads: short-lived signed URLs issued by server after authz; no public raw paths
-- - No client delete; no service_role to browser
-- - Forbidden object names: *.html *.htm *.svg *.js *.mjs *.exe *.sh *.bat *.cmd *.php *.wasm
--
-- OUT OF SCOPE until YES
-- Flip MARKETING_MATERIALS_STORAGE_ACTIVATED
-- Production apply
-- Malware scanner wiring (document quarantine hook in app)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'marketing-materials',
  'marketing-materials',
  false,
  26214400, -- 25 MiB
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Deny-by-default: revoke broad access; policies below are the only path.
-- Platform admin may manage objects under marketing/ prefix.
drop policy if exists marketing_materials_admin_select on storage.objects;
drop policy if exists marketing_materials_admin_insert on storage.objects;
drop policy if exists marketing_materials_admin_update on storage.objects;
drop policy if exists marketing_materials_admin_delete on storage.objects;

create policy marketing_materials_admin_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'marketing-materials'
    and public.is_platform_admin()
  );

create policy marketing_materials_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'marketing-materials'
    and public.is_platform_admin()
    and name ~ '^marketing/[a-z0-9_-]+/(banner|link|file|email)/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,128}$'
    and lower(name) !~ '\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$'
  );

create policy marketing_materials_admin_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'marketing-materials'
    and public.is_platform_admin()
  )
  with check (
    bucket_id = 'marketing-materials'
    and public.is_platform_admin()
    and name ~ '^marketing/[a-z0-9_-]+/(banner|link|file|email)/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,128}$'
    and lower(name) !~ '\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$'
  );

-- Explicitly no delete policy for authenticated — physical delete requires separate YES.
-- (Admins manage lifecycle via material withdraw in Core; objects retained.)

comment on policy marketing_materials_admin_insert on storage.objects is
  'Marketing materials private bucket write — platform admin only; path + extension gates.';
