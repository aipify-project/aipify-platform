-- Nondestructive rollback for sales_partner_seller_invite_writer_v1.
-- Drops writer RPCs and invitation table. Does not touch memberships or email outbox history.

begin;

drop function if exists public.list_sales_partner_seller_invitations(text);
drop function if exists public.accept_sales_partner_seller_invitation(text);
drop function if exists public.revoke_sales_partner_seller_invitation(uuid, boolean);
drop function if exists public.create_sales_partner_seller_invitation(text, text, text, text, text);

drop table if exists public.sales_partner_seller_invitations;

commit;

select 'sales_partner_seller_invite_writer_v1_rolled_back' as status;
