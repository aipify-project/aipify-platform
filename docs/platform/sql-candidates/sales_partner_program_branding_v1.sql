-- PREPARED_ONLY — do not apply until exact owner Staging YES, then separate Production YES.
-- AIPIFY — Sales Partner program branding (white-label) V1
--
-- PURPOSE
--   Additive tenant/program-scoped branding for paid tenant_commercial Sales Partner programs.
--   Distinct from free Aipify CSP. No customer names. No seed rows.
--
-- EFFECTS (when applied)
--   + public.sales_partner_program_branding
--   + public.get_sales_partner_program_branding(uuid)
--   + public.upsert_sales_partner_program_branding(...)
--   RLS: revoke all from public/anon/authenticated; security definer RPCs only
--
-- NON-EFFECTS
--   Does NOT enable email send, checkout, Stripe, or public storage listing
--   Does NOT change csp_* tables
--   Does NOT seed logos or tenant data
--
-- SECURITY
--   Server resolves organization via auth membership; never trust client org/program IDs alone.
--   Logo paths must stay under tenant prefix; no SVG/HTML assets.
--   allow_remove_vendor_attribution always false.
--
-- ROLLBACK
--   DROP FUNCTION public.upsert_sales_partner_program_branding(...);
--   DROP FUNCTION public.get_sales_partner_program_branding(uuid);
--   DROP TABLE public.sales_partner_program_branding;
--
-- OWNER GATES
--   APPLY_BLOCKED_UNTIL_OWNER_YES

begin;

create table if not exists public.sales_partner_program_branding (
  id uuid primary key default gen_random_uuid(),
  owner_tenant_id uuid not null,
  program_id uuid not null references public.sales_partner_programs (id),
  company_name text not null,
  program_name text not null,
  logo_path text,
  primary_color text not null default '#7C3AED',
  secondary_color text not null default '#6366F1',
  website_url text,
  support_contact text,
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
  unique (owner_tenant_id, program_id),
  constraint sales_partner_branding_vendor_lock
    check (allow_remove_vendor_attribution = false),
  constraint sales_partner_branding_hex_primary
    check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  constraint sales_partner_branding_hex_secondary
    check (secondary_color ~ '^#[0-9A-Fa-f]{6}$')
);

create index if not exists sales_partner_program_branding_tenant_idx
  on public.sales_partner_program_branding (owner_tenant_id);

revoke all on table public.sales_partner_program_branding from public, anon, authenticated;

-- Stubs: real bodies must call existing tenant membership helpers when YES is applied.
-- Placeholder raise until owner-approved apply with full grant wiring.

create or replace function public.get_sales_partner_program_branding(p_program_id uuid)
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
  p_program_id uuid,
  p_company_name text,
  p_program_name text,
  p_logo_path text,
  p_primary_color text,
  p_secondary_color text,
  p_website_url text,
  p_support_contact text,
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

revoke all on function public.get_sales_partner_program_branding(uuid) from public, anon, authenticated;
revoke all on function public.upsert_sales_partner_program_branding(
  uuid, text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb, text[], text, text
) from public, anon, authenticated;

commit;
