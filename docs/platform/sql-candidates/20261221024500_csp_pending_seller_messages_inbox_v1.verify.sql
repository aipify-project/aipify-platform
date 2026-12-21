-- Verify pending seller inbox candidate. No writes.
select jsonb_build_object(
  'inbox_helper_present', to_regprocedure('public._csp_messages_inbox_status_ok(text)') is not null,
  'list_uses_inbox_helper',
    position('_csp_messages_inbox_status_ok' in pg_get_functiondef('public.csp_list_partner_messages(uuid,integer,text)'::regprocedure)) > 0,
  'send_uses_inbox_helper',
    position('_csp_messages_inbox_status_ok' in pg_get_functiondef('public.csp_send_partner_message(uuid,text,text,text,uuid,text,text)'::regprocedure)) > 0,
  'send_pending_requires_existing_thread',
    position('p_thread_id is null' in pg_get_functiondef('public.csp_send_partner_message(uuid,text,text,text,uuid,text,text)'::regprocedure)) > 0,
  'materials_still_use_portal_status',
    position('_csp_messages_portal_status_ok' in pg_get_functiondef('public.csp_list_sales_materials(boolean,text)'::regprocedure)) > 0,
  'portal_status_still_excludes_pending',
    position('under_review' in pg_get_functiondef('public._csp_messages_portal_status_ok(text)'::regprocedure)) = 0
) as verify_pending_inbox;
