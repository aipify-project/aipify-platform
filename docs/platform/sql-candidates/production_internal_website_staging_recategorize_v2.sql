-- Recategorize the remaining internal website verification customer as internal.
-- V2 is required because Production rejects environment_type changes while
-- trg_customers_environment_type_immutable is enabled.
-- Does not delete the row, domain, or installation.
-- Not applied. Requires owner YES.

do $recategorize$
begin
  if not exists (
    select 1 from public.customers
    where customer_number = 'AIP-000003'
  ) then
    raise exception 'GUARD FAIL: internal website verification customer missing';
  end if;

  if not exists (
    select 1
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    where c.relname = 'customers'
      and t.tgname = 'trg_customers_environment_type_immutable'
      and not t.tgisinternal
  ) then
    raise exception 'GUARD FAIL: environment_type immutable trigger missing';
  end if;

  alter table public.customers disable trigger trg_customers_environment_type_immutable;

  update public.customers
  set environment_type = 'internal',
      updated_at = now()
  where customer_number = 'AIP-000003'
    and environment_type = 'staging';

  alter table public.customers enable trigger trg_customers_environment_type_immutable;
exception
  when others then
    alter table public.customers enable trigger trg_customers_environment_type_immutable;
    raise;
end;
$recategorize$;
