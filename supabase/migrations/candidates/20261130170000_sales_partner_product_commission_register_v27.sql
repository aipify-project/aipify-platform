-- CANDIDATE ONLY — do not apply without exact owner YES.
-- V27 product-specific commission register + versioned rule snapshots.
-- Supersedes merchant-wide-only commission assumption in 20261130150000 / V26 Item 6–7 design.
-- Does NOT create recruitment/sales-link tables (reuse prior operational candidates).
-- Staging: auedugihkduoaikfusqe · Production: qbcqoixhrvhnuwphefvw
-- Does NOT flip APP flags. Does NOT email. Does NOT credit Production local_fixture.
-- Production local_fixture credit remains forbidden.

begin;

do $preflight$
declare
  v_existing text;
begin
  select string_agg(relname, ', ' order by relname) into v_existing
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname in (
      'sales_partner_merchant_products',
      'sales_partner_merchant_product_mappings',
      'sales_partner_merchant_product_rule_versions',
      'sales_partner_program_commission_scope'
    );
  if v_existing is not null then
    raise exception 'product_commission_tables_already_exist: %', v_existing
      using errcode = 'P0001';
  end if;

  if to_regclass('public.sales_partner_programs') is null then
    raise exception 'dependency_missing_sales_partner_programs' using errcode = 'P0001';
  end if;
end
$preflight$;

create table public.sales_partner_program_commission_scope (
  program_id uuid primary key,
  owner_tenant_id uuid not null,
  scope_mode text not null default 'product_only'
    check (scope_mode in ('general_only', 'product_only', 'combined')),
  general_fallback_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.sales_partner_merchant_products (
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  check (
    (mode = 'fixed' and fixed_amount_minor is not null and percent_basis_points is null)
    or (mode = 'percent' and percent_basis_points is not null and fixed_amount_minor is null)
  ),
  check (percent_basis_points is null or (percent_basis_points >= 0 and percent_basis_points <= 10000)),
  check (fixed_amount_minor is null or fixed_amount_minor >= 0)
);

create table public.sales_partner_merchant_product_mappings (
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

create unique index sales_partner_merchant_product_mappings_variant_uidx
  on public.sales_partner_merchant_product_mappings (owner_tenant_id, program_id, provider_namespace, external_variant_id)
  where external_variant_id is not null;

create unique index sales_partner_merchant_product_mappings_product_uidx
  on public.sales_partner_merchant_product_mappings (owner_tenant_id, program_id, provider_namespace, external_product_id)
  where external_variant_id is null and external_product_id is not null;

create table public.sales_partner_merchant_product_rule_versions (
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

revoke all on table public.sales_partner_program_commission_scope from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_products from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_product_mappings from public, anon, authenticated;
revoke all on table public.sales_partner_merchant_product_rule_versions from public, anon, authenticated;

commit;
