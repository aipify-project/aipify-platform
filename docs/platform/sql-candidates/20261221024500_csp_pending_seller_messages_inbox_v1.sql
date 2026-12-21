-- SQL CANDIDATE — NOT APPLIED
-- Task: AIPIFY_V7_APPROVED_SELLER_COMPLETE_PRODUCTION_FUNCTIONAL_CLOSURE
-- Target: Staging auedugihkduoaikfusqe first (separate YES); Production only after Staging PASS
-- Purpose: Pending seller statuses can list, read, and reply in the existing recruiter
--          message inbox. Operative sales access stays gated by the current active-status
--          helper. Pending reply requires an existing own thread; sellers cannot start a
--          new sales conversation before approval.
-- Does NOT: widen sales materials or avatar status gates, create messages, send mail,
--           mutate applications, or grant merchant cross-tenant access.
-- Gate: exact owner YES token + SHA256. Do not apply from agent without YES PACK.

create or replace function public._csp_messages_inbox_status_ok(p_status text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_status, '') in (
    'registered',
    'applied',
    'under_review',
    'needs_information',
    'approved',
    'in_academy',
    'certified',
    'active',
    'rejected'
  );
$$;

revoke all on function public._csp_messages_inbox_status_ok(text) from public, anon, authenticated, service_role;

create or replace function public.csp_list_partner_messages(p_partner_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 100, p_folder text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if not public._csp_messages_inbox_status_ok(v_p.status) then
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
$function$;

create or replace function public.csp_mark_partner_message_read(p_message_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := coalesce(public.is_platform_admin(), false);
  v_m public.csp_partner_messages%rowtype;
  v_self public.csp_partner_profiles%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if p_message_id is null then
    return jsonb_build_object('found', false, 'error', 'message_id_required');
  end if;

  select * into v_m from public.csp_partner_messages where id = p_message_id for update;
  if not found then
    return jsonb_build_object('found', false, 'error', 'not_found');
  end if;

  if v_admin then
    if v_m.direction <> 'partner_to_admin' then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
  else
    v_self := public._csp_messages_partner_for_auth(v_uid);
    if v_self.id is null then
      return jsonb_build_object('found', false, 'error', 'partner_not_found');
    end if;
    if not public._csp_messages_inbox_status_ok(v_self.status) then
      return jsonb_build_object('found', false, 'error', 'partner_not_active');
    end if;
    if v_m.partner_id <> v_self.id or v_m.direction <> 'admin_to_partner' then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
  end if;

  if v_m.read_at is not null then
    return jsonb_build_object('found', true, 'changed', false, 'message_id', v_m.id, 'read_at', v_m.read_at);
  end if;

  update public.csp_partner_messages
  set read_at = now(), delivery_status = 'read'
  where id = v_m.id
  returning * into v_m;

  update public.csp_partner_message_recipients
  set delivery_status = 'read'
  where message_id = v_m.id;

  return jsonb_build_object('found', true, 'changed', true, 'message_id', v_m.id, 'read_at', v_m.read_at);
end;
$function$;

create or replace function public.csp_partner_message_unread_count()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  if not public._csp_messages_inbox_status_ok(v_p.status) then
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
$function$;

create or replace function public.csp_set_partner_message_folder(p_message_ids uuid[], p_folder text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if not public._csp_messages_inbox_status_ok(v_p.status) then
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
$function$;

create or replace function public.csp_send_partner_message(p_partner_id uuid, p_direction text, p_body text, p_subject text DEFAULT NULL::text, p_thread_id uuid DEFAULT NULL::uuid, p_idempotency_key text DEFAULT NULL::text, p_template_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := coalesce(public.is_platform_admin(), false);
  v_p public.csp_partner_profiles%rowtype;
  v_self public.csp_partner_profiles%rowtype;
  v_existing public.csp_partner_messages%rowtype;
  v_id uuid;
  v_thread uuid;
  v_direction text := nullif(trim(coalesce(p_direction, '')), '');
  v_body text := nullif(trim(coalesce(p_body, '')), '');
  v_subject text := nullif(trim(coalesce(p_subject, '')), '');
  v_key text := nullif(trim(coalesce(p_idempotency_key, '')), '');
begin
  if v_uid is null then
    return jsonb_build_object('found', false, 'error', 'unauthorized');
  end if;
  if p_partner_id is null then
    return jsonb_build_object('found', false, 'error', 'partner_id_required');
  end if;
  if v_direction is null or v_direction not in ('admin_to_partner', 'partner_to_admin') then
    return jsonb_build_object('found', false, 'error', 'invalid_direction');
  end if;
  if v_body is null or char_length(v_body) > 20000 then
    return jsonb_build_object('found', false, 'error', 'invalid_body');
  end if;
  if v_subject is not null and char_length(v_subject) > 500 then
    return jsonb_build_object('found', false, 'error', 'invalid_subject');
  end if;

  select * into v_p from public.csp_partner_profiles where id = p_partner_id;
  if not found then
    return jsonb_build_object('found', false, 'error', 'partner_not_found');
  end if;

  if v_admin then
    if v_direction <> 'admin_to_partner' then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
  else
    v_self := public._csp_messages_partner_for_auth(v_uid);
    if v_self.id is null then
      return jsonb_build_object('found', false, 'error', 'partner_not_found');
    end if;
    if not public._csp_messages_inbox_status_ok(v_self.status) then
      return jsonb_build_object('found', false, 'error', 'partner_not_active');
    end if;
    if not public._csp_messages_portal_status_ok(v_self.status) then
      if p_thread_id is null then
        return jsonb_build_object('found', false, 'error', 'partner_not_active');
      end if;
      if not exists (
        select 1 from public.csp_partner_messages m
        where m.partner_id = v_self.id and m.thread_id = p_thread_id
      ) then
        return jsonb_build_object('found', false, 'error', 'forbidden');
      end if;
    end if;
    if v_self.id <> p_partner_id then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
    if v_direction <> 'partner_to_admin' then
      return jsonb_build_object('found', false, 'error', 'forbidden');
    end if;
  end if;

  if v_key is not null then
    select * into v_existing
    from public.csp_partner_messages
    where partner_id = p_partner_id
      and direction = v_direction
      and idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'found', true,
        'created', false,
        'replayed', true,
        'message_id', v_existing.id,
        'thread_id', v_existing.thread_id
      );
    end if;
  end if;

  v_thread := coalesce(p_thread_id, gen_random_uuid());
  insert into public.csp_partner_messages (
    thread_id, partner_id, direction, subject, body, template_key,
    delivery_status, created_by_auth_user_id, idempotency_key
  ) values (
    v_thread, p_partner_id, v_direction, v_subject, v_body, nullif(trim(coalesce(p_template_key, '')), ''),
    'recorded', v_uid, v_key
  )
  returning id into v_id;

  insert into public.csp_partner_message_recipients (message_id, partner_id, delivery_status)
  values (v_id, p_partner_id, 'recorded')
  on conflict (message_id, partner_id) do nothing;

  perform public._csp_audit(
    v_uid,
    case when v_admin then 'platform_admin' else 'partner' end,
    'partner_message_sent',
    'csp_partner_messages',
    v_id,
    jsonb_build_object(
      'partner_id', p_partner_id,
      'direction', v_direction,
      'thread_id', v_thread,
      'idempotency_key_present', v_key is not null
    )
  );

  return jsonb_build_object(
    'found', true,
    'created', true,
    'replayed', false,
    'message_id', v_id,
    'thread_id', v_thread
  );
exception
  when unique_violation then
    select * into v_existing
    from public.csp_partner_messages
    where partner_id = p_partner_id
      and direction = v_direction
      and idempotency_key = v_key;
    if found then
      return jsonb_build_object(
        'found', true,
        'created', false,
        'replayed', true,
        'message_id', v_existing.id,
        'thread_id', v_existing.thread_id
      );
    end if;
    return jsonb_build_object('found', false, 'error', 'send_failed');
end;
$function$;
