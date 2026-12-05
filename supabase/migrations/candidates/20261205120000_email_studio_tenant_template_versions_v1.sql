-- EMAIL STUDIO V1 — tenant/program template draft + active versions
-- Feature owner: CUSTOMER APP (UI) + Core (persistence)
-- DOES NOT activate send/transport. DOES NOT mutate Aipify Original templates.
-- Apply only after exact owner YES with SHA256 + environment.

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

revoke all on table public.email_studio_template_versions from public, anon, authenticated;
grant select, insert, update on table public.email_studio_template_versions to service_role;

comment on table public.email_studio_template_versions is
  'Email Studio V1 tenant overrides. Original Aipify templates remain code-owned. Transport stays fail-closed until separate YES.';

-- RPCs intentionally omitted from this candidate until owner YES names exact RPC surface.
-- UI gates remain EMAIL_STUDIO_PERSISTENCE_ACTIVATED = false until activation follow-up.

commit;
