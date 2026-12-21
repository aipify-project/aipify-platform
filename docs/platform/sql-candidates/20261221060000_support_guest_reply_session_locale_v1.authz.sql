-- Authorization checks after guest reply locale SQL. No writes. No impersonation.
select jsonb_build_object(
  'persist_not_executable_by_anon',
    not has_function_privilege(
      'anon',
      'public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid,text)',
      'execute'
    ),
  'persist_not_executable_by_authenticated',
    not has_function_privilege(
      'authenticated',
      'public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid,text)',
      'execute'
    ),
  'persist_executable_by_service_role',
    has_function_privilege(
      'service_role',
      'public.persist_platform_support_guest_reply_token(text,uuid,text,timestamptz,uuid,text)',
      'execute'
    ),
  'session_executable_by_anon',
    has_function_privilege('anon', 'public.get_platform_support_guest_reply_session(text)', 'execute'),
  'token_table_not_selectable_by_anon',
    not has_table_privilege('anon', 'public.platform_support_guest_reply_tokens', 'select'),
  'token_table_not_selectable_by_authenticated',
    not has_table_privilege('authenticated', 'public.platform_support_guest_reply_tokens', 'select')
) as guest_reply_locale_authz;
