-- Recategorize the remaining internal website verification customer as internal.
-- Does not delete the row, domain, or installation.
-- Not applied. Requires owner YES.

update public.customers
set environment_type = 'internal',
    updated_at = now()
where customer_number = 'AIP-000003'
  and environment_type = 'staging';
