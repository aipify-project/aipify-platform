-- Nondestructive rollback for sales_partner_seller_invite_delivery_status_persist_v1.
-- Drops the persist RPC only. Invitation rows, memberships, and email history stay.

begin;

drop function if exists public.record_sales_partner_seller_invitation_delivery(uuid, text);

commit;

select 'sales_partner_seller_invite_delivery_status_persist_v1_rolled_back' as status;
