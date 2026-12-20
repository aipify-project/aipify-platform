-- Nondestructive rollback: remove writers. Added nullable columns stay.
drop function if exists public.persist_own_public_seller_optional_application_fields(text, text, text, text, text, text);
drop function if exists public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text);
drop function if exists public.persist_public_merchant_seller_optional_application_fields(uuid, text, text, text, text, text, text, text, text, text);
drop function if exists public.get_own_tenant_sales_partner_seller_application_detail(uuid);
