-- Rollback: restore the previous staging classification for the internal website verification customer.

update public.customers
set environment_type = 'staging',
    updated_at = now()
where customer_number = 'AIP-000003'
  and environment_type = 'internal';
