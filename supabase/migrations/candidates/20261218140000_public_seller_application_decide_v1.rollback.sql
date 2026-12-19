-- ROLLBACK — PUBLIC SELLER APPLICATION DECIDE V1
-- Drops decide RPC only. Does not mutate growth_partner_app_profiles rows.

drop function if exists public.decide_platform_public_seller_application(uuid, text, text, text);
