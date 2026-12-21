-- PREPARED_ONLY
-- APPLY_BLOCKED until the owner replies YES to this exact rollback file.
-- Accidental execution stops before any schema change.
-- Nondestructive: drops only the candidate RPCs and Aipify policy table.
-- Merchant attribution-policy columns are left in place so existing rows stay intact.

do $$
begin
  raise exception 'APPLY_BLOCKED sales_partner_future_purchase_commission_v1_rollback';
end $$;

drop function if exists public.upsert_csp_future_purchase_commission_policy(text, integer, text, text, boolean, text, text);
drop function if exists public.get_csp_future_purchase_commission_policy();
drop function if exists public.upsert_sales_partner_future_purchase_commission_policy(text, text, integer, text, text, boolean, text, text);
drop function if exists public.get_sales_partner_future_purchase_commission_policy(text);
drop table if exists public.csp_future_purchase_commission_policy;
