-- PREPARED_ONLY — do not apply or create Storage buckets without separate owner YES.
-- Agent 4 V10 — Private Sales Partner materials bucket + policies.
--
-- PURPOSE
-- Private bucket for product/campaign images, sales materials, PDFs, presentations.
-- Reuses marketing-materials security pattern; separate bucket for GP ↔ merchant isolation.
--
-- RULES
-- 1. Bucket private: sales-partner-private (public=false)
-- 2. Path: sp/{program_kind}/{owner_tenant_id}/{program_id}/{category}/{asset_id}/{safe_filename}
-- 3. No public raw paths; signed URL TTL ≤ 120s issued by APP server only
-- 4. No service_role to client
-- 5. No authenticated delete (physical delete requires separate YES)
-- 6. Growth Partners CSP and tenant_commercial share bucket but never share path prefixes
--
-- Depends: storage.buckets, storage.objects
-- Does NOT flip SALES_PARTNER_PRIVATE_STORAGE_ACTIVATED.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sales-partner-private',
  'sales-partner-private',
  false,
  26214400,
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

drop policy if exists sales_partner_private_select on storage.objects;
drop policy if exists sales_partner_private_insert on storage.objects;
drop policy if exists sales_partner_private_update on storage.objects;
drop policy if exists sales_partner_private_delete on storage.objects;

-- Deny-by-default for authenticated direct table access.
-- Signed URLs are minted by server after Core authorize RPC.
-- Keep policies tight: no broad tenant SELECT on storage.objects.
-- Platform admin may inspect objects for support (read-only).

create policy sales_partner_private_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'sales-partner-private'
    and public.is_platform_admin()
  );

create policy sales_partner_private_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'sales-partner-private'
    and name ~ '^sp/(tenant_commercial|growth_partners_csp|aipify_owned)/[0-9a-f-]{36}/[0-9a-f-]{36}/(product_image|campaign_image|sales_material|document_pdf|presentation|other_allowed)/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,128}$'
    and lower(name) !~ '\.(html?|svg|js|mjs|exe|sh|bat|cmd|php|wasm)$'
    and name !~ '\.\.'
  );

-- No update/delete policies for authenticated — withdraw in Core; retain objects.

comment on policy sales_partner_private_insert on storage.objects is
  'V10 private SP materials insert — path + extension gates; signed upload via APP server.';
