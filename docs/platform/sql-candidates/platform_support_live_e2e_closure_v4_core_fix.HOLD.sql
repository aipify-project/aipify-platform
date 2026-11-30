-- AIPIFY_AGENT_3_SUPPORT_LIVE_E2E_CLOSURE_V4 — Core SQL candidate (PREPARED ONLY)
-- Environments: Staging auedugihkduoaikfusqe first · Production qbcqoixhrvhnuwphefvw after Staging proof
-- Apply only with exact owner YES naming this file + SHA256 + environment.
-- Does not send email. Does not touch Stripe/auth/MFA. No customer-named fixtures.

-- ---------------------------------------------------------------------------
-- P01 — Assign-to-me: platform admins are auth.users, not customer users rows
-- ---------------------------------------------------------------------------
alter table public.app_portal_support_requests
  drop constraint if exists app_portal_support_requests_assigned_support_owner_id_fkey;

alter table public.app_portal_support_requests
  add constraint app_portal_support_requests_assigned_support_owner_id_fkey
  foreign key (assigned_support_owner_id) references auth.users (id) on delete set null;

create or replace function public.platform_support_assign_ticket(
  p_ticket_id uuid,
  p_assignee_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform public._ppsf258_require_platform_access();
  if p_ticket_id is null then
    raise exception 'invalid argument';
  end if;
  if not exists (select 1 from public.app_portal_support_requests r where r.id = p_ticket_id) then
    raise exception 'not found';
  end if;

  -- null = unassign; otherwise require platform_admins membership (assign-to-me path).
  if p_assignee_user_id is not null then
    if not exists (
      select 1 from public.platform_admins pa where pa.user_id = p_assignee_user_id
    ) then
      raise exception 'assignee_not_platform_admin';
    end if;
  end if;

  update public.app_portal_support_requests
  set assigned_support_owner_id = p_assignee_user_id,
      updated_at = timezone('utc', now())
  where id = p_ticket_id;

  insert into public.platform_support_ticket_admin_audit (
    ticket_id, event_type, description, performed_by, metadata
  ) values (
    p_ticket_id, 'assignment', 'Assignee updated', v_uid,
    jsonb_build_object('assignee_user_id', p_assignee_user_id)
  );

  return jsonb_build_object('ok', true, 'assignee_user_id', p_assignee_user_id);
end;
$$;

revoke all on function public.platform_support_assign_ticket(uuid, uuid) from public, anon;
grant execute on function public.platform_support_assign_ticket(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- P03–P05 — Mirror customer portal replies into Platform message ledger
-- ---------------------------------------------------------------------------
create or replace function public.reply_app_portal_support_request(
  p_id uuid,
  p_body text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ctx jsonb;
  v_r public.app_portal_support_requests;
  v_user_id uuid;
  v_body text := left(trim(coalesce(p_body, '')), 5000);
  v_msg_id uuid;
  v_plat_msg_id uuid;
  v_existing uuid;
begin
  if char_length(v_body) < 1 then
    raise exception 'empty_body';
  end if;

  v_ctx := public._apsr271_access_context();
  v_user_id := (v_ctx->>'user_id')::uuid;

  select * into v_r from public.app_portal_support_requests where id = p_id for update;
  if v_r.id is null then raise exception 'Support request not found'; end if;
  if not public._apsr271_can_view_request(v_r.company_id, v_r.created_by, v_ctx) then
    raise exception 'Support request access denied';
  end if;

  if v_r.status in ('closed', 'archived') then
    raise exception 'case_closed';
  end if;

  if p_idempotency_key is not null and length(trim(p_idempotency_key)) > 0 then
    select m.id into v_existing
    from public.app_portal_support_request_messages m
    where m.request_id = p_id
      and m.author_user_id = v_user_id
      and m.body = v_body
      and m.created_at > now() - interval '2 minutes'
    order by m.created_at desc
    limit 1;
    if v_existing is not null then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'message_id', v_existing,
        'email_status', 'not_sent'
      );
    end if;
  end if;

  insert into public.app_portal_support_request_messages (
    request_id, company_id, author_user_id, author_role, visibility, body, email_status
  ) values (
    p_id, v_r.company_id, v_user_id, 'customer', 'customer_visible', v_body, 'not_sent'
  ) returning id into v_msg_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status
  ) values (
    p_id, 'inbound', left(v_body, 20000), v_user_id, 'customer', 'inbox_persisted'
  ) returning id into v_plat_msg_id;

  update public.app_portal_support_requests
  set status = case
        when status in ('waiting_for_customer', 'resolved', 'open', 'in_progress', 'in_review', 'new', 'reopened')
          then 'waiting_for_aipify'
        else status
      end,
      updated_at = now()
  where id = p_id;

  perform public._apsr271_log_event(
    p_id,
    v_r.company_id,
    'customer_portal_reply',
    'Customer posted a portal message',
    v_user_id,
    jsonb_build_object(
      'message_id', v_msg_id,
      'platform_message_id', v_plat_msg_id,
      'email_status', 'not_sent'
    )
  );

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'message_id', v_msg_id,
    'platform_message_id', v_plat_msg_id,
    'email_status', 'not_sent'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- P09 — Counts: critical + in_progress from same scoped Core aggregation
-- ---------------------------------------------------------------------------
create or replace function public.get_platform_app_portal_support_request_counts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_open integer := 0;
  v_waiting integer := 0;
  v_waiting_aipify integer := 0;
  v_needs integer := 0;
  v_resolved integer := 0;
  v_total integer := 0;
  v_critical integer := 0;
  v_in_progress integer := 0;
begin
  perform public._ppsf258_require_platform_access();

  select
    count(*)::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened')
    )::integer,
    count(*) filter (
      where r.status in ('waiting_for_customer', 'waiting_for_aipify')
    )::integer,
    count(*) filter (
      where r.status = 'waiting_for_aipify'
    )::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened', 'waiting_for_aipify', 'in_progress', 'new')
    )::integer,
    count(*) filter (
      where r.status in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) in ('critical', 'urgent', 'high')
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (
      where r.status = 'in_progress'
    )::integer
  into v_total, v_open, v_waiting, v_waiting_aipify, v_needs, v_resolved, v_critical, v_in_progress
  from public.app_portal_support_requests r
  join public.companies c on c.id = r.company_id
  where (
      coalesce(c.is_platform, false) = false
      or coalesce(nullif(trim(r.channel), ''), 'app_portal') in ('web', 'partner')
    );

  return jsonb_build_object(
    'ok', true,
    'source', 'app_portal_support_requests',
    'privacy_note',
      'Counts are APP ticket SoT only. Do not display alongside usage_statistics.support_requests_handled as one metric.',
    'counts', jsonb_build_object(
      'total', v_total,
      'open', v_open,
      'waiting', v_waiting,
      'waiting_for_aipify', v_waiting_aipify,
      'needs_attention', v_needs,
      'resolved_or_closed', v_resolved,
      'critical', v_critical,
      'in_progress', v_in_progress
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    raise exception 'Platform portal access denied';
end;
$$;

-- ---------------------------------------------------------------------------
-- P03 — Timeline: include customer-visible APP messages + original request body
-- ---------------------------------------------------------------------------
create or replace function public.get_platform_app_portal_support_request(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row public.app_portal_support_requests;
  v_company_name text;
  v_timeline jsonb := '[]'::jsonb;
begin
  perform public._ppsf258_require_platform_access();

  if p_id is null then
    return jsonb_build_object(
      'ok', false,
      'found', false,
      'source', 'app_portal_support_requests',
      'error', 'not_found'
    );
  end if;

  select r.*
  into v_row
  from public.app_portal_support_requests r
  join public.companies c on c.id = r.company_id
  where r.id = p_id
    and (
      coalesce(c.is_platform, false) = false
      or coalesce(nullif(trim(r.channel), ''), 'app_portal') in ('web', 'partner')
    );

  if not found then
    return jsonb_build_object(
      'ok', false,
      'found', false,
      'source', 'app_portal_support_requests',
      'error', 'not_found'
    );
  end if;

  select c.name into v_company_name
  from public.companies c
  where c.id = v_row.company_id;

  select coalesce(jsonb_agg(e.entry order by e.sort_at asc, e.sort_key asc), '[]'::jsonb)
  into v_timeline
  from (
    select *
    from (
      -- Opening customer request as chronological first bubble (not a second ledger).
      select
        v_row.created_at as sort_at,
        '0-opening'::text as sort_key,
        jsonb_build_object(
          'id', v_row.id,
          'at', v_row.created_at,
          'created_at', v_row.created_at,
          'event_type', 'inbound_message',
          'description', left(coalesce(v_row.description, v_row.title, ''), 500),
          'body_text', left(coalesce(v_row.description, v_row.title, ''), 20000),
          'direction', 'inbound',
          'delivery_status', 'inbox_persisted',
          'performed_by', v_row.created_by,
          'metadata', jsonb_build_object(
            'kind', 'opening_request',
            'direction', 'inbound',
            'author_role', 'customer',
            'delivery_status', 'inbox_persisted'
          )
        ) as entry
      where coalesce(nullif(btrim(v_row.description), ''), nullif(btrim(v_row.title), '')) is not null

      union all

      select
        m.created_at as sort_at,
        m.id::text as sort_key,
        jsonb_build_object(
          'id', m.id,
          'at', m.created_at,
          'created_at', m.created_at,
          'event_type', case
            when m.direction = 'internal_note' then 'internal_note'
            when m.direction = 'outbound' then 'external_reply_draft'
            when m.direction = 'inbound' then 'inbound_message'
            else coalesce(nullif(btrim(m.direction), ''), 'message')
          end,
          'description', left(coalesce(m.body_text, ''), 500),
          'body_text', left(coalesce(m.body_text, ''), 20000),
          'direction', m.direction,
          'delivery_status', m.delivery_status,
          'performed_by', m.author_user_id,
          'metadata', jsonb_build_object(
            'kind', 'message',
            'message_id', m.id,
            'delivery_status', m.delivery_status,
            'direction', m.direction,
            'author_role', m.author_role
          )
        ) as entry
      from public.platform_support_ticket_messages m
      where m.ticket_id = v_row.id

      union all

      -- Historical APP customer-visible messages not yet mirrored to platform ledger.
      select
        am.created_at as sort_at,
        ('app-' || am.id::text) as sort_key,
        jsonb_build_object(
          'id', am.id,
          'at', am.created_at,
          'created_at', am.created_at,
          'event_type', case
            when am.author_role in ('support', 'platform_agent', 'aipify') then 'external_reply_draft'
            else 'inbound_message'
          end,
          'description', left(coalesce(am.body, ''), 500),
          'body_text', left(coalesce(am.body, ''), 20000),
          'direction', case
            when am.author_role in ('support', 'platform_agent', 'aipify') then 'outbound'
            else 'inbound'
          end,
          'delivery_status', coalesce(am.email_status, 'inbox_persisted'),
          'performed_by', am.author_user_id,
          'metadata', jsonb_build_object(
            'kind', 'app_message',
            'message_id', am.id,
            'delivery_status', coalesce(am.email_status, 'inbox_persisted'),
            'direction', case
              when am.author_role in ('support', 'platform_agent', 'aipify') then 'outbound'
              else 'inbound'
            end,
            'author_role', am.author_role,
            'visibility', am.visibility
          )
        ) as entry
      from public.app_portal_support_request_messages am
      where am.request_id = v_row.id
        and am.company_id = v_row.company_id
        and am.visibility = 'customer_visible'
        and not exists (
          select 1
          from public.platform_support_ticket_messages pm
          where pm.ticket_id = v_row.id
            and pm.body_text = left(coalesce(am.body, ''), 20000)
            and abs(extract(epoch from (pm.created_at - am.created_at))) < 5
        )

      union all

      select
        a.created_at as sort_at,
        a.id::text as sort_key,
        jsonb_build_object(
          'id', a.id,
          'at', a.created_at,
          'created_at', a.created_at,
          'event_type', a.event_type,
          'description', left(coalesce(a.description, ''), 500),
          'performed_by', a.performed_by,
          'metadata', coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object('kind', 'admin_audit')
        ) as entry
      from public.platform_support_ticket_admin_audit a
      where a.ticket_id = v_row.id

      union all

      select
        l.created_at as sort_at,
        l.id::text as sort_key,
        jsonb_build_object(
          'id', l.id,
          'at', l.created_at,
          'created_at', l.created_at,
          'event_type', l.event_type,
          'description', left(coalesce(l.description, ''), 300),
          'performed_by', l.performed_by,
          'metadata', jsonb_build_object('kind', 'app_audit')
        ) as entry
      from public.app_portal_support_request_audit_logs l
      where l.request_id = v_row.id
        and l.company_id = v_row.company_id
    ) u
    order by u.sort_at asc, u.sort_key asc
    limit 200
  ) e;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'source', 'app_portal_support_requests',
    'privacy_note',
      'Platform Support detail read of APP ticket SoT. Timeline includes messages, APP customer-visible messages, admin audit, and APP request audit.',
    'item', public._psstrv1_detail_item(v_row, v_company_name),
    'timeline', v_timeline
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    raise exception 'Platform portal access denied';
end;
$$;

-- ---------------------------------------------------------------------------
-- A02 — Localize APP presence notify title/body by ticket source_locale
-- (UI also overlays locale registry; Core should stop writing mixed EN/NO.)
-- ---------------------------------------------------------------------------
create or replace function public.platform_support_send_public_reply(
  p_ticket_id uuid,
  p_body text,
  p_idempotency_key text default null,
  p_template_id text default null,
  p_template_version integer default null,
  p_include_signature boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := left(btrim(coalesce(p_body, '')), 5000);
  v_ticket public.app_portal_support_requests%rowtype;
  v_app_msg_id uuid;
  v_plat_msg_id uuid;
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing uuid;
  v_is_platform boolean := false;
  v_customer_id uuid := null;
  v_customer_count integer := 0;
  v_notification_id uuid := null;
  v_notify_skip_reason text := null;
  v_locale text := 'en';
  v_title text := 'New reply from Aipify Support';
  v_notify_body text := 'Open Customer Support to read the reply.';
begin
  perform public._ppsf258_require_platform_access();

  if p_ticket_id is null or char_length(v_body) < 1 then
    raise exception 'invalid argument';
  end if;

  select * into v_ticket
  from public.app_portal_support_requests
  where id = p_ticket_id
  for update;

  if v_ticket.id is null then
    raise exception 'not found';
  end if;

  if v_key is not null then
    select message_id into v_existing
    from public.platform_support_public_reply_idempotency
    where actor_user_id = v_uid
      and ticket_id = p_ticket_id
      and idempotency_key = v_key;
    if v_existing is not null then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'id', v_existing,
        'app_message_id', v_existing,
        'direction', 'outbound',
        'delivery_status', 'inbox_persisted',
        'email_status', 'not_sent'
      );
    end if;
  end if;

  insert into public.app_portal_support_request_messages (
    request_id, company_id, author_user_id, author_role, visibility, body, email_status
  ) values (
    v_ticket.id, v_ticket.company_id, v_uid, 'support', 'customer_visible', v_body, 'not_sent'
  ) returning id into v_app_msg_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status,
    template_id, template_version, signature_version
  ) values (
    v_ticket.id, 'outbound', left(v_body, 20000), v_uid, 'platform_agent', 'inbox_persisted',
    nullif(btrim(coalesce(p_template_id, '')), ''), p_template_version, null
  ) returning id into v_plat_msg_id;

  update public.app_portal_support_requests
  set status = case
        when status in ('new', 'open', 'in_progress', 'waiting_for_aipify', 'reopened')
          then 'waiting_for_customer'
        else status
      end,
      updated_at = timezone('utc', now())
  where id = v_ticket.id;

  insert into public.platform_support_ticket_admin_audit (
    ticket_id, event_type, description, performed_by, metadata
  ) values (
    v_ticket.id,
    'public_reply_sent',
    'Public reply persisted to customer inbox (email not sent)',
    v_uid,
    jsonb_build_object(
      'app_message_id', v_app_msg_id,
      'platform_message_id', v_plat_msg_id,
      'delivery_status', 'inbox_persisted',
      'email_status', 'not_sent',
      'include_signature', coalesce(p_include_signature, false)
    )
  );

  if v_key is not null then
    insert into public.platform_support_public_reply_idempotency (
      actor_user_id, ticket_id, idempotency_key, message_id
    ) values (v_uid, v_ticket.id, v_key, v_app_msg_id)
    on conflict do nothing;
  end if;

  select lower(coalesce(nullif(btrim(u.preferred_locale), ''), 'en'))
  into v_locale
  from public.users u
  where u.id = v_ticket.created_by;
  v_locale := coalesce(v_locale, 'en');
  if v_locale like 'no%' then
    v_title := 'Nytt svar fra Aipify Support';
    v_notify_body := 'Åpne Kundeservice for å lese svaret.';
  elsif v_locale like 'sv%' then
    v_title := 'Nytt svar från Aipify Support';
    v_notify_body := 'Öppna Kundservice för att läsa svaret.';
  elsif v_locale like 'da%' then
    v_title := 'Nyt svar fra Aipify Support';
    v_notify_body := 'Åbn Kundeservice for at læse svaret.';
  elsif v_locale like 'pl%' then
    v_title := 'Nowa odpowiedź od Aipify Support';
    v_notify_body := 'Otwórz Obsługę klienta, aby przeczytać odpowiedź.';
  elsif v_locale like 'uk%' then
    v_title := 'Нова відповідь від Aipify Support';
    v_notify_body := 'Відкрийте Службу підтримки, щоб прочитати відповідь.';
  else
    v_title := 'New reply from Aipify Support';
    v_notify_body := 'Open Customer Support to read the reply.';
  end if;

  begin
    select coalesce(c.is_platform, false) into v_is_platform
    from public.companies c
    where c.id = v_ticket.company_id;

    if coalesce(v_is_platform, false) = true then
      v_notify_skip_reason := 'platform_company';
    else
      select count(*)::int into v_customer_count
      from public.customers cu
      where cu.company_id = v_ticket.company_id;

      if v_customer_count = 1 then
        select cu.id into v_customer_id
        from public.customers cu
        where cu.company_id = v_ticket.company_id;

        v_notification_id := public.record_presence_notification(
          v_customer_id,
          'support_public_reply',
          'important',
          v_title,
          v_notify_body,
          '["in_app"]'::jsonb,
          '[]'::jsonb,
          '/app/support/requests/' || v_ticket.id::text,
          jsonb_build_object(
            'ticket_id', v_ticket.id,
            'company_id', v_ticket.company_id,
            'app_message_id', v_app_msg_id,
            'platform_message_id', v_plat_msg_id,
            'source', 'platform_support_send_public_reply',
            'locale', v_locale
          )
        );
      elsif v_customer_count = 0 then
        v_notify_skip_reason := 'no_customer_for_company';
      else
        v_notify_skip_reason := 'ambiguous_multi_customer';
      end if;
    end if;
  exception when others then
    v_notification_id := null;
    v_customer_id := null;
    v_notify_skip_reason := 'notify_soft_fail';
  end;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'id', v_app_msg_id,
    'app_message_id', v_app_msg_id,
    'platform_message_id', v_plat_msg_id,
    'direction', 'outbound',
    'delivery_status', 'inbox_persisted',
    'email_status', 'not_sent',
    'notification_id', v_notification_id,
    'presence_tenant_id', v_customer_id,
    'notify_skip_reason', v_notify_skip_reason
  );
end;
$$;

select 'PREPARED_ONLY_platform_support_live_e2e_closure_v4_core_fix' as draft_marker;
