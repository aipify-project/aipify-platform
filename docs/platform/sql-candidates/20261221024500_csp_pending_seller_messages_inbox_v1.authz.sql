-- Authorization checks after pending inbox SQL. No writes. No impersonation.
select jsonb_build_object(
  'inbox_helper_not_executable_by_anon',
    not has_function_privilege('anon', 'public._csp_messages_inbox_status_ok(text)', 'execute'),
  'inbox_helper_not_executable_by_authenticated',
    not has_function_privilege('authenticated', 'public._csp_messages_inbox_status_ok(text)', 'execute'),
  'list_still_security_definer',
    (select prosecdef from pg_proc where oid = 'public.csp_list_partner_messages(uuid,integer,text)'::regprocedure),
  'send_still_security_definer',
    (select prosecdef from pg_proc where oid = 'public.csp_send_partner_message(uuid,text,text,text,uuid,text,text)'::regprocedure)
) as pending_inbox_authz;
