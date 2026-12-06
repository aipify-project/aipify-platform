-- Rollback for public checkout published catalog read RPC
-- Staging: auedugihkduoaikfusqe · Production only with separate YES

begin;

drop function if exists public.get_public_checkout_published_catalog();

commit;
