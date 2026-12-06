-- ROLLBACK CANDIDATE ONLY — Staging auedugihkduoaikfusqe after YES apply of
-- 20261206160000_sales_partner_public_recruitment_read_apply_v1.sql
-- Nondestructive for application/landing rows: drops public RPCs only.

begin;

drop function if exists public.submit_public_sales_partner_seller_application(text, text, text, text, text, text);
drop function if exists public.get_public_sales_partner_recruitment_landing(text);

commit;
