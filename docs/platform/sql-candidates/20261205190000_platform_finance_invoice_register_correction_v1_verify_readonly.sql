-- READONLY VERIFY — Invoice register correction V1
-- No writes. Safe on Production/Staging after apply.

select
  to_regclass('public.platform_invoice_economic_classifications') is not null as classification_table_present,
  to_regprocedure('public.get_platform_finance_invoice_register(boolean)') is not null as register_rpc_present,
  public._platform_finance_invoice_register_definition_version() as definition_version;

select
  c.invoice_id,
  c.record_class,
  i.invoice_number,
  i.amount,
  i.currency,
  i.kid_number,
  i.provider_payment_id
from public.platform_invoice_economic_classifications c
join public.invoices i on i.id = c.invoice_id
where i.invoice_number = 'AIP-INV-000001';

-- Verified cash only: must include NOK 499 Stripe projection; must exclude EUR 299 placeholder.
select public.get_platform_finance_invoice_register(true) as verified_cash_register;

-- Full register: placeholder visible with class, plus Stripe projection.
select public.get_platform_finance_invoice_register(false) as full_register;

-- Preserve inventory
select
  (select count(*) from public.payment_events
    where provider_event_id = 'evt_1UhA4zJYPkrdM68VOOjFcV3j'
      and event_type = 'payment_succeeded') as pe_499_count,
  (select count(*) from public.sales_partner_paid_license_activations
    where payment_ref = 'evt_1UhA4zJYPkrdM68VOOjFcV3j'
      and license_level_key = 'starter') as spa_499_count,
  (select count(*) from public.subscriptions
    where id = 'bf8a5bcc-92b6-4f1e-bc65-de8c1bafb26f'
      and status = 'active') as lifetime_active_count,
  (select count(*) from public.invoices
    where id = '5ddc5fbb-17ee-44c3-a881-1a8f8d5f8ccf'
      and amount = 299.00
      and upper(currency) = 'EUR') as placeholder_row_preserved;
