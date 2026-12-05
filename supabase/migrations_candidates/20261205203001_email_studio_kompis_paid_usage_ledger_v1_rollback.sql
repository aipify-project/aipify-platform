-- ROLLBACK CANDIDATE — nondestructive recovery for Email Studio Kompis paid usage ledger.
-- DO NOT APPLY without owner YES.

drop function if exists public.commit_email_studio_kompis_paid_usage_tokens(uuid, integer, integer, numeric);
drop function if exists public.reserve_email_studio_kompis_paid_usage(uuid, integer);
drop table if exists public.email_studio_kompis_paid_usage_daily;
