-- ROLLBACK — nondestructive. Drops only the customer-active language list RPC.
-- Does not delete platform_language_definitions or change language activation.

drop function if exists public.list_customer_active_language_definitions();
