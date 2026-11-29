-- SQL CANDIDATE ONLY — NOT APPLIED.
-- AIPIFY_SELLER_COMMUNICATION_OPERATIONAL_COMPLETE_MASTER_V2
-- Purpose: per-user archive / soft-delete / restore for partner messages.
-- Never hard-deletes csp_partner_messages. Counterpart folder state is independent.
-- Requires owner YES. Staging first. Local disposable PG proof before apply.

create table if not exists public.csp_partner_message_user_state (
  message_id uuid not null references public.csp_partner_messages(id) on delete restrict,
  user_id uuid not null,
  folder text not null check (folder in ('inbox', 'sent', 'archive', 'trash')),
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index if not exists csp_partner_message_user_state_user_folder_idx
  on public.csp_partner_message_user_state (user_id, folder, updated_at desc);

alter table public.csp_partner_message_user_state enable row level security;
alter table public.csp_partner_message_user_state force row level security;
revoke all on table public.csp_partner_message_user_state from public, anon, authenticated;

create or replace function public.csp_set_partner_message_folder(
  p_message_ids uuid[],
  p_folder text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := coalesce(public.is_platform_admin(), false);
  v_p public.csp_partner_profiles%rowtype;
  v_folder text := nullif(trim(coalesce(p_folder, '')), '');
  v_id uuid;
  v_ok integer := 0;
  v_denied integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized', 'backend_ready', true);
  end if;
  if v_folder is null or v_folder not in ('inbox', 'sent', 'archive', 'trash') then
    return jsonb_build_object('found', false, 'error', 'invalid_folder', 'backend_ready', true);
  end if;
  if p_message_ids is null or cardinality(p_message_ids) = 0 then
    return jsonb_build_object('found', false, 'error', 'message_ids_required', 'backend_ready', true);
  end if;
  if cardinality(p_message_ids) > 100 then
    return jsonb_build_object('found', false, 'error', 'too_many_ids', 'backend_ready', true);
  end if;

  if not v_admin then
    v_p := public._csp_messages_partner_for_auth(v_uid);
    if v_p.id is null then
      return jsonb_build_object('found', false, 'error', 'partner_not_found', 'backend_ready', true);
    end if;
    if not public._csp_messages_portal_status_ok(v_p.status) then
      return jsonb_build_object('found', false, 'error', 'partner_not_active', 'backend_ready', true);
    end if;
  end if;

  foreach v_id in array p_message_ids loop
    if v_admin then
      if exists (select 1 from public.csp_partner_messages m where m.id = v_id) then
        insert into public.csp_partner_message_user_state (message_id, user_id, folder, updated_at)
        values (v_id, v_uid, v_folder, now())
        on conflict (message_id, user_id) do update
          set folder = excluded.folder, updated_at = now();
        v_ok := v_ok + 1;
      else
        v_denied := v_denied + 1;
      end if;
    else
      if exists (
        select 1 from public.csp_partner_messages m
        where m.id = v_id and m.partner_id = v_p.id
      ) then
        insert into public.csp_partner_message_user_state (message_id, user_id, folder, updated_at)
        values (v_id, v_uid, v_folder, now())
        on conflict (message_id, user_id) do update
          set folder = excluded.folder, updated_at = now();
        v_ok := v_ok + 1;
      else
        v_denied := v_denied + 1;
      end if;
    end if;
  end loop;

  return jsonb_build_object(
    'found', true,
    'backend_ready', true,
    'updated', v_ok,
    'denied', v_denied,
    'folder', v_folder
  );
end;
$$;

create or replace function public.csp_restore_partner_message_folder(
  p_message_ids uuid[],
  p_folder text default 'inbox'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  return public.csp_set_partner_message_folder(p_message_ids, coalesce(nullif(trim(p_folder), ''), 'inbox'));
end;
$$;

revoke all on function public.csp_set_partner_message_folder(uuid[], text) from public, anon;
revoke all on function public.csp_restore_partner_message_folder(uuid[], text) from public, anon;
grant execute on function public.csp_set_partner_message_folder(uuid[], text) to authenticated;
grant execute on function public.csp_restore_partner_message_folder(uuid[], text) to authenticated;
