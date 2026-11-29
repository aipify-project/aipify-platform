-- CANDIDATE ONLY. Do not apply without YES_AGENT4_V13_STAGING_CUSTOMER_NUMBER_MIN.
-- Env: Staging auedugihkduoaikfusqe only.
-- Staging is missing public.customer_number_seq and public.format_customer_number(bigint).
-- Production already has both. complete_growth_partner_public_signup calls them
-- only when a customer row must be inserted.
--
-- Minimal objects copied from the existing billing definition.
-- No setval. No invoice objects. No seed. No DROP. No replay of the billing migration.

begin;

create sequence if not exists public.customer_number_seq start 1;

create or replace function public.format_customer_number(p_seq bigint)
returns text
language sql
immutable
set search_path = public
as $$
  select 'AIP-' || lpad(p_seq::text, 6, '0');
$$;

revoke all on function public.format_customer_number(bigint) from public;
grant execute on function public.format_customer_number(bigint) to anon, authenticated;

commit;
