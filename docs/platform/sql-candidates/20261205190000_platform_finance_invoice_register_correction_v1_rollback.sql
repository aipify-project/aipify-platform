-- ROLLBACK — Platform Finance invoice register correction V1
-- Nondestructive relative to economic history:
--   DROPs new RPC/helper + classification table only.
-- Does NOT delete invoices, payment_events, SPA activations, or Lifetime subscriptions.
-- Does NOT restore/alter invoice amounts (they were never overwritten by forward SQL).
-- AUTOMATIC_ROLLBACK=NO — apply only with explicit owner YES.

begin;

drop function if exists public.get_platform_finance_invoice_register(boolean);
drop function if exists public._platform_finance_invoice_register_definition_version();
drop table if exists public.platform_invoice_economic_classifications;

commit;
