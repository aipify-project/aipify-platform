-- EMAIL STUDIO V1.1 — template versions + explicit RLS (supersedes prior V1 table hash)
-- Feature owner: CUSTOMER APP (UI) + Core (persistence) + PLATFORM (platform company drafts)
-- DOES NOT activate send/transport. DOES NOT mutate Aipify Original templates.
-- Idempotent: safe when table already exists from prior Staging apply.
-- Apply only after exact owner YES with THIS file's SHA256 + environment.

begin;

create table if not exists public.email_studio_template_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid null,
  template_key text not null,
  locale text not null,
  version_status text not null
    check (version_status in ('draft', 'active', 'archived')),
  subject text not null,
  preheader text not null default '',
  heading text not null default '',
  body text not null,
  cta_label text not null default '',
  signature text not null default '',
  sender_display_name text not null default '',
  sections jsonb not null default '[]'::jsonb,
  based_on_original_key text not null,
  revision text not null,
  activated_at timestamptz null,
  activated_by uuid null,
  created_by uuid null,
  updated_by uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint email_studio_template_versions_sections_is_array
    check (jsonb_typeof(sections) = 'array')
);

create unique index if not exists email_studio_template_versions_one_active_uidx
  on public.email_studio_template_versions (
    organization_id,
    coalesce(program_id, '00000000-0000-0000-0000-000000000000'::uuid),
    template_key,
    locale
  )
  where version_status = 'active';

create unique index if not exists email_studio_template_versions_one_draft_uidx
  on public.email_studio_template_versions (
    organization_id,
    coalesce(program_id, '00000000-0000-0000-0000-000000000000'::uuid),
    template_key,
    locale
  )
  where version_status = 'draft';

create index if not exists email_studio_template_versions_org_idx
  on public.email_studio_template_versions (organization_id, template_key, locale);

-- Explicit RLS — deny direct PostgREST access; service_role bypasses RLS for
-- authorized APP/Platform server paths after route-level role checks.
alter table public.email_studio_template_versions enable row level security;

revoke all on table public.email_studio_template_versions from public, anon, authenticated;

-- Least privilege: service_role may select/insert/update only (no delete/truncate).
-- Soft-archive via version_status='archived'; never hard-delete from grants.
grant select, insert, update on table public.email_studio_template_versions to service_role;

-- No policies for anon/authenticated → RLS denies all direct client table access.
-- Drop any accidental permissive policies from prior experiments.
drop policy if exists email_studio_template_versions_select_authenticated
  on public.email_studio_template_versions;
drop policy if exists email_studio_template_versions_write_authenticated
  on public.email_studio_template_versions;
drop policy if exists email_studio_template_versions_all
  on public.email_studio_template_versions;

comment on table public.email_studio_template_versions is
  'Email Studio V1.1 tenant/program overrides. RLS forced; no direct authenticated grants. Writes via service_role after APP/Platform auth or security definer RPCs. Original Aipify templates remain code-owned. Transport fail-closed.';

commit;
