-- SQL CANDIDATE ONLY — NOT APPLIED.
-- AIPIFY_SELLER_COMMUNICATION_OPERATIONAL_COMPLETE_MASTER_V2
-- Purpose: lightweight unread count for partner topbar (no full message list).
-- Requires owner YES. Staging first, then Production. No reapply if present.
--
-- Apply order in consolidated YES pack:
--   1) csp_partner_message_folder_state_v1.sql (creates user_state table)
--   2) this file (counts unread excluding per-user archive/trash)
--
-- Dependencies (must already exist):
--   public.csp_partner_messages
--   public.csp_partner_message_user_state
--   public._csp_messages_partner_for_auth(uuid)
--   public._csp_messages_portal_status_ok(text)
--   public.is_platform_admin()

create or replace function public.csp_partner_message_unread_count()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_p public.csp_partner_profiles%rowtype;
  v_count integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized', 'backend_ready', true);
  end if;

  -- Platform admins do not use partner unread badge via this RPC.
  if coalesce(public.is_platform_admin(), false) then
    return jsonb_build_object(
      'found', true,
      'backend_ready', true,
      'unread_count', 0,
      'scope', 'platform_admin_noop'
    );
  end if;

  v_p := public._csp_messages_partner_for_auth(v_uid);
  if v_p.id is null then
    return jsonb_build_object('found', false, 'error', 'partner_not_found', 'backend_ready', true);
  end if;
  if not public._csp_messages_portal_status_ok(v_p.status) then
    return jsonb_build_object('found', false, 'error', 'partner_not_active', 'backend_ready', true);
  end if;

  select count(*)::integer into v_count
  from public.csp_partner_messages m
  where m.partner_id = v_p.id
    and m.direction = 'admin_to_partner'
    and m.read_at is null
    and coalesce(
      (
        select s.folder
        from public.csp_partner_message_user_state s
        where s.message_id = m.id
          and s.user_id = v_uid
      ),
      'inbox'
    ) not in ('archive', 'trash');

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'unread_count', coalesce(v_count, 0),
    'partner_id', v_p.id
  );
end;
$$;

revoke all on function public.csp_partner_message_unread_count() from public, anon;
grant execute on function public.csp_partner_message_unread_count() to authenticated;

comment on function public.csp_partner_message_unread_count() is
  'Partner-scoped unread admin_to_partner count for topbar badge. Never returns invented 0 on auth failure. Respects per-user archive/trash.';
