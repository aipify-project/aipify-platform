-- SQL CANDIDATE ONLY — NOT APPLIED.
-- AIPIFY_SELLER_COMMUNICATION_FINAL_ACTIVATION_MASTER_V3
-- Purpose: list partner messages with per-user folder + optional folder filter.
-- Depends on: csp_partner_message_user_state (folder_state_v1).
-- Staging may already have folder_state; Production requires B then this.
-- Never hard-deletes. No broad grants.

create or replace function public.csp_list_partner_messages(
  p_partner_id uuid default null,
  p_limit integer default 100,
  p_folder text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := coalesce(public.is_platform_admin(), false);
  v_p public.csp_partner_profiles%rowtype;
  v_partner uuid;
  v_limit integer := greatest(1, least(coalesce(p_limit, 100), 500));
  v_folder text := nullif(trim(coalesce(p_folder, '')), '');
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized', 'backend_ready', true);
  end if;

  if v_folder is not null and v_folder not in ('inbox', 'sent', 'archive', 'trash') then
    return jsonb_build_object('found', false, 'error', 'invalid_folder', 'backend_ready', true);
  end if;

  if v_admin then
    v_partner := p_partner_id;
  else
    v_p := public._csp_messages_partner_for_auth(v_uid);
    if v_p.id is null then
      return jsonb_build_object('found', false, 'error', 'partner_not_found', 'backend_ready', true);
    end if;
    if not public._csp_messages_portal_status_ok(v_p.status) then
      return jsonb_build_object('found', false, 'error', 'partner_not_active', 'backend_ready', true);
    end if;
    v_partner := v_p.id;
    if p_partner_id is not null and p_partner_id <> v_partner then
      return jsonb_build_object('found', false, 'error', 'forbidden', 'backend_ready', true);
    end if;
  end if;

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'folder_filter', v_folder,
    'messages', coalesce((
      select jsonb_agg(row_to_json(x)::jsonb order by x.created_at desc)
      from (
        select
          m.id,
          m.thread_id,
          m.partner_id,
          m.direction,
          m.subject,
          m.body,
          m.delivery_status,
          m.created_at,
          m.read_at,
          m.created_by_auth_user_id,
          coalesce(s.folder, 'inbox') as folder
        from public.csp_partner_messages m
        left join public.csp_partner_message_user_state s
          on s.message_id = m.id and s.user_id = v_uid
        where (v_partner is null or m.partner_id = v_partner)
          and (
            v_folder is null
            or coalesce(s.folder, 'inbox') = v_folder
            or (
              v_folder = 'sent'
              and coalesce(s.folder, 'inbox') not in ('archive', 'trash')
              and (
                (v_admin and m.direction = 'admin_to_partner')
                or (not v_admin and m.direction = 'partner_to_admin')
              )
            )
            or (
              v_folder = 'inbox'
              and coalesce(s.folder, 'inbox') = 'inbox'
            )
          )
        order by m.created_at desc
        limit v_limit
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.csp_list_partner_messages(uuid, integer, text) from public, anon;
grant execute on function public.csp_list_partner_messages(uuid, integer, text) to authenticated;

-- Keep prior 2-arg overload callable for older clients by redefining if needed.
create or replace function public.csp_list_partner_messages(
  p_partner_id uuid default null,
  p_limit integer default 100
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return public.csp_list_partner_messages(p_partner_id, p_limit, null);
end;
$$;

revoke all on function public.csp_list_partner_messages(uuid, integer) from public, anon;
grant execute on function public.csp_list_partner_messages(uuid, integer) to authenticated;
