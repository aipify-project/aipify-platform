-- Presence notifications — align unread_count with client read_at semantics
-- Status: NOT APPLIED · requires separate exact owner YES
-- Target: Production qbcqoixhrvhnuwphefvw (Aipify Core) after Staging proof
-- Staging: auedugihkduoaikfusqe
--
-- Root cause (code review Communication Center V1 P0):
--   list_presence_notifications unread_count filters status in ('pending','delivered')
--   but does not require read_at IS NULL.
--   Client isNotificationUnread() treats any read_at as read.
--   Rare status/read_at skew leaves the unread badge sticky after mark-as-read.
--
-- Fix: additive WHERE read_at IS NULL on unread_count (and unread_only list filter).
-- Does NOT create a parallel notification table.
-- Does NOT enable email/push.
-- Does NOT change archive semantics.
--
-- Preflight:
--   list_presence_notifications / list_presence_notification_inbox exist
--   skip if unread_count body already includes "read_at is null"
-- Rollback: restore prior function bodies from schema history

create or replace function public.list_presence_notifications(
  p_limit integer default 20,
  p_unread_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
begin
  v_tenant_id := public._presence_tenant_for_auth();
  if v_tenant_id is null then
    return jsonb_build_object('notifications', '[]'::jsonb, 'unread_count', 0);
  end if;

  return jsonb_build_object(
    'notifications', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', d.id,
            'event_type', d.event_type,
            'level', d.level,
            'title', d.title,
            'body', d.body,
            'status', d.status,
            'channels', d.channels,
            'actions', d.actions,
            'action_href', d.action_href,
            'metadata', d.metadata,
            'created_at', d.created_at,
            'read_at', d.read_at,
            'archived_at', d.archived_at
          )
          order by d.created_at desc
        )
        from (
          select distinct on (
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text)
          ) n.*
          from public.presence_notifications n
          where n.tenant_id = v_tenant_id
            and n.archived_at is null
            and not public._presence_notification_is_test(n.metadata)
            and (
              not p_unread_only
              or (
                n.status in ('pending', 'delivered')
                and n.read_at is null
              )
            )
          order by
            coalesce(public._presence_notification_dedupe_key(n.event_type, n.metadata), n.id::text),
            n.created_at desc
        ) d
        limit greatest(p_limit, 1)
      ),
      '[]'::jsonb
    ),
    'unread_count', (
      select count(*)::integer
      from public.presence_notifications n
      where n.tenant_id = v_tenant_id
        and n.archived_at is null
        and not public._presence_notification_is_test(n.metadata)
        and n.status in ('pending', 'delivered')
        and n.read_at is null
    )
  );
end;
$$;

revoke all on function public.list_presence_notifications(integer, boolean) from public, anon;
grant execute on function public.list_presence_notifications(integer, boolean) to authenticated;
