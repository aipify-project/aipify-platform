-- platform_support_guest_reply_token_store_rollback_v1
-- Nondestructive rollback companion: drop guest-reply RPCs + table only.
-- Does not delete ticket messages already persisted via guest submit.
-- Not authorized until owner YES for rollback.

drop function if exists public.submit_platform_support_guest_reply(text, text, text);
drop function if exists public.get_platform_support_guest_reply_session(text);
drop function if exists public.persist_platform_support_guest_reply_token(text, uuid, text, timestamptz, uuid);

drop table if exists public.platform_support_guest_reply_tokens;
