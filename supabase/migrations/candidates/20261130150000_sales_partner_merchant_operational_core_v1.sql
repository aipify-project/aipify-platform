-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Sales Partner merchant operational Core: applications, sales links, materials/learning,
-- plus recruitment/commission/conversion tables if missing.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip APP flags. Does NOT send email. Does NOT credit live merchant orders.
-- Does NOT change Growth Partners (CSP) commission rules.
-- Depends: sales_partner_programs + sales_partner_program_memberships already LIVE.

begin;

create table if not exists public.sales_partner_recruitment_landings (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  slug text,
  status text not null default 'draft' check (status in ('draft', 'published', 'unpublished')),
  company_display_name text not null default '',
  program_display_name text not null default '',
  headline text not null default '',
  intro text not null default '',
  benefits_text text not null default '',
  support_contact text,
  destination_website_url text,
  terms_url text,
  privacy_url text,
  logo_path text,
  published_snapshot jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id)
);

create unique index if not exists sales_partner_recruitment_landings_slug_uidx
  on public.sales_partner_recruitment_landings (slug)
  where slug is not null and status = 'published';

create table if not exists public.sales_partner_seller_applications (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  applicant_auth_user_id uuid,
  applicant_email text not null,
  full_name text not null,
  company_name text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'declined', 'withdrawn')),
  recruitment_landing_id uuid,
  idempotency_key text not null,
  decided_at timestamptz,
  decided_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, idempotency_key)
);

create unique index if not exists sales_partner_seller_applications_pending_email_uidx
  on public.sales_partner_seller_applications (owner_tenant_id, program_id, lower(applicant_email))
  where status = 'pending';

create table if not exists public.sales_partner_merchant_sales_links (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  seller_membership_id uuid,
  label text not null,
  destination_url text not null,
  destination_path text not null default '',
  token text not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, token)
);

create table if not exists public.sales_partner_merchant_materials (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  title text not null,
  body text not null default '',
  external_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sales_partner_merchant_learning_items (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  title text not null,
  body text not null default '',
  external_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sales_partner_merchant_commission_rules (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  mode text not null check (mode in ('fixed', 'percent')),
  fixed_amount_minor bigint,
  currency text,
  percent_basis_points integer,
  approval_delay_days integer,
  effective_from timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, effective_from)
);

create table if not exists public.sales_partner_merchant_conversion_events (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  seller_membership_id uuid,
  provider text not null,
  provider_event_id text not null,
  provider_order_id text not null,
  event_kind text not null,
  currency text not null,
  net_eligible_minor bigint not null,
  sales_link_token text,
  occurred_at timestamptz not null,
  idempotency_key text not null,
  commission_rule_snapshot jsonb,
  commission_minor bigint,
  status text not null default 'registered',
  created_at timestamptz not null default now(),
  unique (owner_tenant_id, program_id, idempotency_key)
);

create table if not exists public.sales_partner_merchant_settlements (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  seller_membership_id uuid,
  currency text not null,
  amount_minor bigint not null,
  status text not null default 'recorded'
    check (status in ('recorded', 'confirmed', 'void')),
  external_reference text,
  notes text,
  created_by_auth_user_id uuid,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

revoke all on table public.sales_partner_recruitment_landings from public, anon, authenticated;
revoke all on table public.sales_partner_seller_applications from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_sales_links from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_materials from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_learning_items from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_commission_rules from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_conversion_events from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_settlements from public, anon, authenticated;

-- RPCs intentionally omitted here — follow-up YES names security-definer bodies after schema shape approval.
-- Seat activation already LIVE: activate_sales_partner_seller_seat / assert_sales_partner_seller_capacity.

commit;
