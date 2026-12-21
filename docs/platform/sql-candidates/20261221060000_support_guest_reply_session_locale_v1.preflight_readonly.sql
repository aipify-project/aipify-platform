-- READ ONLY. Guest reply locale preflight. No writes.
select jsonb_build_object(
  'guest_reply_table', to_regclass('public.platform_support_guest_reply_tokens') is not null,
  'guest_reply_session', to_regprocedure('public.get_platform_support_guest_reply_session(text)') is not null,
  'legacy_persist', to_regprocedure('public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid)') is not null,
  'locale_persist', to_regprocedure('public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid,text)') is not null,
  'locale_column',
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'platform_support_guest_reply_tokens'
        and column_name = 'locale'
    ),
  'session_hardcodes_null_locale',
    case
      when to_regprocedure('public.get_platform_support_guest_reply_session(text)') is null then null
      else position('''locale'', null' in pg_get_functiondef('public.get_platform_support_guest_reply_session(text)'::regprocedure)) > 0
    end,
  'users_preferred_locale',
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'users' and column_name = 'preferred_locale'
    ),
  'ticket_table', to_regclass('public.app_portal_support_requests') is not null
) as guest_reply_locale_preflight;
