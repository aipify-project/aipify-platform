-- ROLLBACK candidate for list_seller_authorized_companies Production install.
-- Safe: drops only this projection RPC. Does not touch memberships, programs,
-- invitations, variants, Academy, or Agent 3 engines.

begin;

drop function if exists public.list_seller_authorized_companies();

commit;
