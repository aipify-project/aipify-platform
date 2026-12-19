-- Nondestructive rollback for sales_partner_merchant_commission_rule_reader_v1.
-- Drops the reader RPC only. Saved commission rules stay.

begin;

drop function if exists public.get_sales_partner_merchant_commission_rule(text);

commit;

select 'sales_partner_merchant_commission_rule_reader_v1_rolled_back' as status;
