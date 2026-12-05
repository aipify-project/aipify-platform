-- CANDIDATE ONLY — SQL_APPLY=NO until exact owner Staging YES.
-- Permanent merchant product + commission register schema (Sales Partner).
-- Supersedes draft-hostile checks in 20261130170000 for Staging (tables absent 2026-12-05 RO probe).
-- Draft import may omit commission; publish requires explicit percent OR fixed (>0).
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw (Production NOT in this YES).
-- Does NOT flip APP flags. Does NOT email. Does NOT activate attribution economics.

begin;

do $preflight$
begin
  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
end
$preflight$;

create table if not exists public.sales_partner_program_commission_scope (
  program_id uuid primary key,
  owner_tenant_id uuid not null,
  scope_mode text not null default 'product_only'
    check (scope_mode in ('general_only', 'product_only', 'combined')),
  general_fallback_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.sales_partner_merchant_products (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  product_name text not null,
  reference_price_minor bigint,
  currency text not null,
  mode text not null check (mode in ('fixed', 'percent')),
  fixed_amount_minor bigint,
  percent_basis_points integer,
  earning_trigger text not null
    check (earning_trigger in (
      'first_confirmed_payment',
      'second_distinct_paid_period',
      'every_qualifying_payment'
    )),
  is_subscription_product boolean not null default false,
  sales_page_url text,
  short_description text,
  image_url text,
  approval_delay_days integer,
  manual_approval_required boolean not null default true,
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived', 'excluded')),
  exclude_from_general_fallback boolean not null default false,
  source_connection_id text,
  source_provider_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  check (percent_basis_points is null or (percent_basis_points >= 0 and percent_basis_points <= 10000)),
  check (fixed_amount_minor is null or fixed_amount_minor >= 0),
  check (
    publication_status <> 'published'
    or (
      (mode = 'fixed' and fixed_amount_minor is not null and fixed_amount_minor > 0 and percent_basis_points is null)
      or (mode = 'percent' and percent_basis_points is not null and percent_basis_points > 0 and percent_basis_points <= 10000 and fixed_amount_minor is null)
    )
  ),
  check (
    publication_status <> 'published'
    or (
      nullif(trim(product_name), '') is not null
      and nullif(trim(coalesce(short_description, '')), '') is not null
      and nullif(trim(coalesce(image_url, '')), '') is not null
      and nullif(trim(coalesce(sales_page_url, '')), '') is not null
      and sales_page_url ~* '^https://'
      and reference_price_minor is not null
      and reference_price_minor > 0
      and char_length(currency) = 3
    )
  )
);

create table if not exists public.sales_partner_merchant_product_mappings (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.sales_partner_merchant_products(id),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  provider_namespace text not null,
  external_product_id text,
  external_variant_id text,
  created_at timestamptz not null default now(),
  check (external_product_id is not null or external_variant_id is not null)
);

create unique index if not exists sales_partner_merchant_product_mappings_variant_uidx
  on public.sales_partner_merchant_product_mappings (owner_tenant_id, program_id, provider_namespace, external_variant_id)
  where external_variant_id is not null;

create unique index if not exists sales_partner_merchant_product_mappings_product_uidx
  on public.sales_partner_merchant_product_mappings (owner_tenant_id, program_id, provider_namespace, external_product_id)
  where external_variant_id is null and external_product_id is not null;

create table if not exists public.sales_partner_merchant_product_rule_versions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.sales_partner_merchant_products(id),
  program_id uuid not null,
  owner_tenant_id uuid not null,
  version_no integer not null,
  rule_snapshot jsonb not null,
  effective_from timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (product_id, version_no)
);

create index if not exists sales_partner_merchant_products_tenant_program_idx
  on public.sales_partner_merchant_products (owner_tenant_id, program_id, publication_status);

revoke all on table public.sales_partner_program_commission_scope from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_products from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_product_mappings from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_product_rule_versions from public, anon, authenticated;

alter table public.sales_partner_program_commission_scope enable row level security;
alter table public.sales_partner_merchant_products enable row level security;
alter table public.sales_partner_merchant_product_mappings enable row level security;
alter table public.sales_partner_merchant_product_rule_versions enable row level security;

commit;
