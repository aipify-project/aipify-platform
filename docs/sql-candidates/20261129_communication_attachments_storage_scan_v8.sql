-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES + REAL SCAN PROVIDER
-- Token suggestion: YES_COMMUNICATION_ATTACHMENTS_STORAGE_SCAN_V8
-- ENV=production PROJECT_REF=qbcqoixhrvhnuwphefvw (after Staging proof)
--
-- Extends V7 storage intent (SHA e6d7b227…) with metadata + scan/quarantine tables.
-- Does NOT create storage.buckets (environment-specific).
-- Does NOT enable upload. Upload remains COMMUNICATION_ATTACHMENTS_UPLOAD_ALLOWED=false
-- until scan provider + private bucket YES.
--
-- Layers:
--   1) Metadata: communication_attachment_objects
--   2) Scan: communication_attachment_scans (pending|clean|infected|scan_unavailable|quarantined)
--   3) Access: signed download RPC only when scan=clean AND membership-gated parent access
--
-- Intended private bucket name: communication_attachments
-- Path: {company_id}/{parent_id}/{attachment_id}_{safe_filename}
-- Anon: none. Public policies: none. Executable MIME: forbidden.
-- Retention: soft-expire after COMMUNICATION_ATTACHMENT_RETENTION_DAYS; never hard-delete audit.
--
-- Rollback: drop RPCs; retain tables/audit unless owner explicitly approves DROP.

create table if not exists public.communication_attachment_objects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  parent_kind text not null check (parent_kind in ('support_ticket', 'tcm_message', 'csp_message')),
  parent_id uuid not null,
  storage_bucket text not null default 'communication_attachments',
  object_path text not null,
  original_filename text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 10485760),
  uploaded_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  purged_at timestamptz,
  unique (storage_bucket, object_path)
);

create index if not exists communication_attachment_objects_parent_idx
  on public.communication_attachment_objects (parent_kind, parent_id, created_at desc);

create table if not exists public.communication_attachment_scans (
  attachment_id uuid primary key references public.communication_attachment_objects(id) on delete restrict,
  scan_state text not null default 'pending'
    check (scan_state in ('pending', 'clean', 'infected', 'scan_unavailable', 'quarantined')),
  scanner_provider text,
  scanned_at timestamptz,
  failure_reason text,
  updated_at timestamptz not null default now()
);

create table if not exists public.communication_attachment_audit (
  id uuid primary key default gen_random_uuid(),
  attachment_id uuid not null references public.communication_attachment_objects(id) on delete restrict,
  actor_auth_user_id uuid,
  action text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.communication_attachment_objects enable row level security;
alter table public.communication_attachment_objects force row level security;
alter table public.communication_attachment_scans enable row level security;
alter table public.communication_attachment_scans force row level security;
alter table public.communication_attachment_audit enable row level security;
alter table public.communication_attachment_audit force row level security;

revoke all on table public.communication_attachment_objects from public, anon, authenticated;
revoke all on table public.communication_attachment_scans from public, anon, authenticated;
revoke all on table public.communication_attachment_audit from public, anon, authenticated;

-- Signed download stub: always fail-closed until upload YES wires real storage + scan.
create or replace function public.request_communication_attachment_signed_url(
  p_attachment_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_obj public.communication_attachment_objects%rowtype;
  v_scan public.communication_attachment_scans%rowtype;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;
  select * into v_obj from public.communication_attachment_objects where id = p_attachment_id;
  if v_obj.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into v_scan from public.communication_attachment_scans where attachment_id = v_obj.id;
  if v_scan.attachment_id is null or v_scan.scan_state is distinct from 'clean' then
    return jsonb_build_object('ok', false, 'error', 'scan_not_clean', 'scan_state', coalesce(v_scan.scan_state, 'pending'));
  end if;
  -- Membership gate for parent access must be implemented before upload YES.
  -- Until then: deny (no signed URL issuance).
  return jsonb_build_object('ok', false, 'error', 'download_not_enabled');
end;
$$;

revoke all on function public.request_communication_attachment_signed_url(uuid) from public, anon;
grant execute on function public.request_communication_attachment_signed_url(uuid) to authenticated, service_role;

-- Intentionally no INSERT into storage.buckets.
select 1;
