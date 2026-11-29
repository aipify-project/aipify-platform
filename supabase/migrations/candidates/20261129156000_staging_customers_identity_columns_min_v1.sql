-- CANDIDATE ONLY. Do not apply without YES_AGENT4_V14_STAGING_CUSTOMERS_IDENTITY_MIN.
-- Env: Staging auedugihkduoaikfusqe only.
-- Staging public.customers currently has only:
--   id, company_id, full_name, phone, updated_at
-- Growth Partner signup and customer_number formatting need Production-compatible
-- identity columns. This candidate adds missing columns only.
--
-- NON-EFFECTS
--   No DROP. No delete. No Production data copy. No setval. No seed customers.
--   Does not create format_customer_number or customer_number_seq
--   (see 20261129155000_staging_customer_number_format_min_v1.sql after this).
--
-- ORDER
--   1) this file
--   2) 20261129155000_staging_customer_number_format_min_v1.sql
--   3) optional tenant_modules min candidate

begin;

alter table public.customers
  add column if not exists customer_number text,
  add column if not exists customer_type text,
  add column if not exists company_name text,
  add column if not exists organization_number text,
  add column if not exists email text,
  add column if not exists country text,
  add column if not exists language text,
  add column if not exists status text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists environment_type text,
  add column if not exists slug text,
  add column if not exists timezone text;

-- Unique customer_number when present (allows existing null rows).
do $idx$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.customers'::regclass
      and conname = 'customers_customer_number_key'
  ) then
    alter table public.customers
      add constraint customers_customer_number_key unique (customer_number);
  end if;
end;
$idx$;

alter table public.customers enable row level security;
revoke all on table public.customers from anon, authenticated;

commit;
