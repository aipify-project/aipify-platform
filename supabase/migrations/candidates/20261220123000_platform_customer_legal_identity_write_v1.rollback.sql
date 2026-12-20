-- Recovery for platform customer legal identity write V1.
-- Drops the new writer and audit table. Does not rewrite customer rows.

drop function if exists public.update_platform_portal_customer_legal_identity(
  uuid, text, text, text, text, boolean, text, text
);

drop table if exists public.platform_customer_legal_identity_writes;
