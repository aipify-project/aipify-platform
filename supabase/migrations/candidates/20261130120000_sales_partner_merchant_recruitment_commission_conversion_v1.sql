-- CANDIDATE ONLY — do not apply without exact owner YES.
-- Sales Partner merchant recruitment draft/publish + commission rules + conversion ingest foundation.
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip APP activation flags. Does NOT send email. Does NOT credit live merchant orders.
-- Preserve Growth Partners SaaS commission rules untouched.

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

revoke all on table public.sales_partner_recruitment_landings from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_commission_rules from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_conversion_events from public, anon, authenticated;

-- RPCs intentionally omitted in this candidate shell until YES names exact security-definer bodies.
-- Apply + RPC grant pack will be a follow-up candidate with SHA256 after owner approval of schema shape.

commit;
