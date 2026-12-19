-- Rollback: restore the previous staging classification for the internal website verification customer.
-- Disables the immutable trigger only for this reverse write, then re-enables it.

do $rollback$
begin
  alter table public.customers disable trigger trg_customers_environment_type_immutable;

  update public.customers
  set environment_type = 'staging',
      updated_at = now()
  where customer_number = 'AIP-000003'
    and environment_type = 'internal';

  alter table public.customers enable trigger trg_customers_environment_type_immutable;
exception
  when others then
    alter table public.customers enable trigger trg_customers_environment_type_immutable;
    raise;
end;
$rollback$;
