-- Staging rollback: drop the list reader that was absent before V4.
-- Do not run on Production. Production already had this function.
drop function if exists public.list_platform_public_seller_applications();
