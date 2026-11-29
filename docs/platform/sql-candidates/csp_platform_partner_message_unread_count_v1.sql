-- SQL CANDIDATE ONLY — NOT APPLIED.
-- AIPIFY_SELLER_COMMUNICATION_FINAL_ACTIVATION_MASTER_V3
-- Purpose: lightweight unread count for Platform Admin seller alerts (no full list).
-- Counts partner_to_admin with read_at is null. Platform admin only.
-- Requires owner YES. Staging first recommended. No reapply if present.

create or replace function public.csp_platform_partner_message_unread_count()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized', 'backend_ready', true);
  end if;
  if not coalesce(public.is_platform_admin(), false) then
    return jsonb_build_object('found', false, 'error', 'forbidden', 'backend_ready', true);
  end if;

  select count(*)::integer into v_count
  from public.csp_partner_messages m
  left join public.csp_partner_message_user_state s
    on s.message_id = m.id and s.user_id = v_uid
  where m.direction = 'partner_to_admin'
    and m.read_at is null
    and coalesce(s.folder, 'inbox') not in ('archive', 'trash');

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'unread_count', coalesce(v_count, 0),
    'scope', 'platform_admin'
  );
end;
$$;

revoke all on function public.csp_platform_partner_message_unread_count() from public, anon;
grant execute on function public.csp_platform_partner_message_unread_count() to authenticated;

comment on function public.csp_platform_partner_message_unread_count() is
  'Platform-admin unread partner_to_admin count for seller alerts badge. Never invents 0 on auth failure.';
