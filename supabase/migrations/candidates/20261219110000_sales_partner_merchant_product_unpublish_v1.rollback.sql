-- Nondestructive rollback for sales_partner_merchant_product_unpublish_v1.
-- Drops the unpublish RPC only. Product rows and publication history stay.

begin;

drop function if exists public.unpublish_sales_partner_merchant_product(uuid, boolean, text);

commit;

select 'sales_partner_merchant_product_unpublish_v1_rolled_back' as status;
