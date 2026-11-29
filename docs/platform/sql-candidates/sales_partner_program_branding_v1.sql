-- PREPARED_ONLY — do not apply until exact owner Staging YES, then separate Production YES.
-- AIPIFY — Sales Partner program branding (white-label) V1
--
-- PURPOSE
--   Additive organization-scoped branding for paid tenant_commercial Sales Partner programs.
--   Distinct from free Aipify CSP. No customer names. No seed rows. No SVG/HTML logos.
--
-- EFFECTS (when applied with activated bodies)
--   + public.sales_partner_program_branding
--   + public.get_sales_partner_program_branding(text)
--   + public.upsert_sales_partner_program_branding(...)
--   RLS: revoke all from public/anon/authenticated; security definer RPCs only
--
-- NON-EFFECTS
--   Does NOT enable email send, checkout, Stripe, or public storage listing
--   Does NOT change csp_* / marketing_materials tables
--   Does NOT seed logos or tenant data
--   Does NOT create sales_partner_programs (no hard FK — program_key text until Core program SoR exists)
--
-- SECURITY
--   Server resolves organization via auth membership; never trust client org IDs alone.
--   Logo paths must stay under tenant prefix; raster mime only (png/jpeg/webp).
--   allow_remove_vendor_attribution always false.
--
-- ROLLBACK
--   DROP FUNCTION public.upsert_sales_partner_program_branding(...);
--   DROP FUNCTION public.get_sales_partner_program_branding(text);
--   DROP TABLE public.sales_partner_program_branding;
--
-- OWNER GATES
--   APPLY_BLOCKED_UNTIL_OWNER_YES
--   Bodies below raise until replace with membership-checked implementations on YES apply.

begin;

create table if not exists public.sales_partner_program_branding (
  id uuid primary key default gen_random_uuid(),
  owner_organization_id uuid not null,
  program_key text not null default 'tenant_commercial',
  company_name text not null,
  program_name text not null,
  logo_path text,
  logo_content_type text,
  primary_color text not null default '#7C3AED',
  secondary_color text not null default '#6366F1',
  website_url text,
  support_contact text,
  contact_email text,
  sender_display_name text,
  reply_to_email text,
  custom_from_allowed boolean not null default false,
  terms_url text,
  privacy_url text,
  social_links jsonb not null default '[]'::jsonb,
  program_locales text[] not null default array['en']::text[],
  default_locale text not null default 'en',
  allow_remove_vendor_attribution boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_organization_id, program_key),
  constraint sales_partner_branding_vendor_lock
    check (allow_remove_vendor_attribution = false),
  constraint sales_partner_branding_hex_primary
    check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint sales_partner_branding_hex_secondary
    check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint sales_partner_branding_logo_mime
    check (
      logo_content_type is null
      or logo_content_type in ('image/png', 'image/jpeg', 'image/webp')
    ),
  constraint sales_partner_branding_program_key
    check (program_key in ('tenant_commercial'))
);

create index if not exists sales_partner_program_branding_org_idx
  on public.sales_partner_program_branding (owner_organization_id);

revoke all on table public.sales_partner_program_branding from public, anon, authenticated;

-- Stubs: replace bodies on YES apply with membership helpers + real read/write.
create or replace function public.get_sales_partner_program_branding(p_program_key text default 'tenant_commercial')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'sales_partner_branding_not_activated'
    using errcode = 'P0001';
end;
$$;

create or replace function public.upsert_sales_partner_program_branding(
  p_program_key text,
  p_company_name text,
  p_program_name text,
  p_logo_path text,
  p_logo_content_type text,
  p_primary_color text,
  p_secondary_color text,
  p_website_url text,
  p_support_contact text,
  p_contact_email text,
  p_sender_display_name text,
  p_reply_to_email text,
  p_custom_from_allowed boolean,
  p_terms_url text,
  p_privacy_url text,
  p_social_links jsonb,
  p_program_locales text[],
  p_default_locale text,
  p_idempotency_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'sales_partner_branding_not_activated'
    using errcode = 'P0001';
end;
$$;

revoke all on function public.get_sales_partner_program_branding(text) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_program_branding(
  text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text[], text, text
) from public, anon, authenticated;

commit;
