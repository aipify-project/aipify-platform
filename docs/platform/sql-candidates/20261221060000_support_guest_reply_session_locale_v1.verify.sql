-- Verify guest reply locale candidate. No writes.
select jsonb_build_object(
  'locale_column_present',
    exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'platform_support_guest_reply_tokens'
        and column_name = 'locale'
    ),
  'persist_accepts_locale',
    to_regprocedure('public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid,text)') is not null,
  'legacy_persist_absent',
    to_regprocedure('public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid)') is null,
  'session_returns_locale_expression',
    position('''locale'', v_locale' in pg_get_functiondef('public.get_platform_support_guest_reply_session(text)'::regprocedure)) > 0,
  'session_no_longer_hardcodes_null_locale',
    position('''locale'', null' in pg_get_functiondef('public.get_platform_support_guest_reply_session(text)'::regprocedure)) = 0,
  'session_does_not_return_email',
    position('recipient_email' in pg_get_functiondef('public.get_platform_support_guest_reply_session(text)'::regprocedure)) = 0,
  'submit_still_present',
    to_regprocedure('public.submit_platform_support_guest_reply(text,text,text)') is not null
) as verify_guest_reply_locale;
