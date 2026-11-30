-- AIPIFY_AGENT_3_SUPPORT_V7_STAGING_READINESS_AND_OPERATIONAL_CLOSURE_V8
-- PREPARED ONLY — DO NOT APPLY without exact owner YES naming this file + SHA256 + Staging env.
-- HOLD V7 immutable: platform_support_core_security_final_closure_v7.sql
--   SHA256 3317f80d2dc05777d4b037e503c500147ed1f5fc687ec2fecc4f571bed46aea0
-- HOLD V6: 7eb2c2097a764000b987517891744868f8fe8768ea113cd818b58cc5f14a900b
-- HOLD V5: b620ffc271dd2c644ee851834e327bfb97e59b925e2581c2184c5c05dc9cff4c
-- HOLD V4: 7d0804d4f81580c9c5a145bd17cb1ca3d284ad74da91cbbaae6167138742e6ad
-- Staging auedugihkduoaikfusqe ONLY. Production qbcqoixhrvhnuwphefvw forbidden.
-- No email send. No Stripe. No auth/MFA. No C28E10B3 mutation.
--
-- V7 residual defects closed here:
-- 1) New-ticket operator notify via AFTER INSERT trigger (APP + web + partner + any inserter)
-- 2) Remove duplicate notify from create_app_portal_support_request body (trigger owns it)
-- 3) Reconcile remains SECURITY DEFINER wrapper-callable; authorized API is ordinary-code companion
-- Retains V6/V7 P0 ACL, active-admin NULL deny, SHA-256 idempotency, timeline has_more.

begin;


-- ---------------------------------------------------------------------------
-- 0) Preflight — assignment FK orphans (must be zero before constraint swap)
-- ---------------------------------------------------------------------------
do $$
declare
  v_orphans integer;
  v_assigned integer;
begin
  select count(*)::int,
         count(*) filter (
           where assigned_support_owner_id is not null
             and not exists (select 1 from auth.users u where u.id = assigned_support_owner_id)
         )::int
  into v_assigned, v_orphans
  from public.app_portal_support_requests;

  if v_orphans > 0 then
    raise exception 'preflight_assign_fk_orphans=% (assigned=%) — refuse silent nulling', v_orphans, v_assigned;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1) Additive schema — mirror identity, customer-reply idempotency, operator inbox
-- ---------------------------------------------------------------------------
alter table public.platform_support_ticket_messages
  add column if not exists source_app_message_id uuid;

create unique index if not exists platform_support_ticket_messages_source_app_msg_uidx
  on public.platform_support_ticket_messages (source_app_message_id)
  where source_app_message_id is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'platform_support_ticket_messages_source_app_message_id_fkey'
  ) then
    alter table public.platform_support_ticket_messages
      add constraint platform_support_ticket_messages_source_app_message_id_fkey
      foreign key (source_app_message_id)
      references public.app_portal_support_request_messages (id)
      on delete set null;
  end if;
end $$;

create table if not exists public.app_portal_support_reply_idempotency (
  company_id uuid not null,
  actor_user_id uuid not null,
  request_id uuid not null references public.app_portal_support_requests (id) on delete cascade,
  idempotency_key text not null,
  message_id uuid not null references public.app_portal_support_request_messages (id) on delete cascade,
  platform_message_id uuid null,
  payload_hash text not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (actor_user_id, request_id, idempotency_key)
);

alter table public.app_portal_support_reply_idempotency enable row level security;
revoke all on public.app_portal_support_reply_idempotency from public, anon, authenticated;

create table if not exists public.platform_support_operator_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_auth_user_id uuid not null references auth.users (id) on delete cascade,
  event_type text not null,
  level text not null default 'important',
  title text not null,
  body text not null,
  action_href text not null,
  ticket_id uuid not null references public.app_portal_support_requests (id) on delete cascade,
  source_app_message_id uuid null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  read_at timestamptz null,
  archived_at timestamptz null
);

create unique index if not exists platform_support_operator_notifications_dedupe_uidx
  on public.platform_support_operator_notifications (
    recipient_auth_user_id,
    event_type,
    coalesce(source_app_message_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

create index if not exists platform_support_operator_notifications_inbox_idx
  on public.platform_support_operator_notifications (recipient_auth_user_id, created_at desc);

alter table public.platform_support_operator_notifications enable row level security;
revoke all on public.platform_support_operator_notifications from public, anon, authenticated;

create table if not exists public.platform_support_notify_delivery_diagnostics (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid null,
  source_app_message_id uuid null,
  channel text not null,
  diagnostic_code text not null,
  diagnostic_detail text null,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.platform_support_notify_delivery_diagnostics enable row level security;
revoke all on public.platform_support_notify_delivery_diagnostics from public, anon, authenticated;



-- Drop V5 externally-callable composite-ticket timeline overload (never trust caller row).
drop function if exists public._psv5_support_timeline_page(public.app_portal_support_requests, timestamptz, text, integer);


-- ---------------------------------------------------------------------------
-- 1b) Canonical active platform admin gate (NULL status denies)
-- ---------------------------------------------------------------------------
create or replace function public._ppsf258_require_platform_access()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.platform_admins pa
    where pa.auth_user_id = auth.uid()
      and pa.role in ('super_admin', 'platform_support')
      and pa.status = 'active'
  ) then
    raise exception 'Platform portal access denied';
  end if;
end;
$$;

revoke all on function public._ppsf258_require_platform_access() from public, anon, authenticated;
grant execute on function public._ppsf258_require_platform_access() to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Shared helpers — ticket scope, reply auth, status transitions, locale
-- ---------------------------------------------------------------------------
create or replace function public._psv5_ticket_in_platform_scope(p_ticket_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_portal_support_requests r
    join public.companies c on c.id = r.company_id
    where r.id = p_ticket_id
      and (
        coalesce(c.is_platform, false) = false
        or coalesce(nullif(trim(r.channel), ''), 'app_portal') in ('web', 'partner')
      )
  );
$$;

revoke all on function public._psv5_ticket_in_platform_scope(uuid) from public, anon, authenticated;

create or replace function public._psv5_require_active_platform_admin(p_auth_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- status='active' is canonical denial for suspended/revoked (no suspended_at dependency —
  -- Staging and Production both expose status; do not require suspended_at for Staging parity).
  if p_auth_user_id is null
     or not exists (
       select 1
       from public.platform_admins pa
       where pa.auth_user_id = p_auth_user_id
         and pa.role in ('super_admin', 'platform_support')
         and pa.status = 'active'
     )
  then
    raise exception 'assignee_not_platform_admin';
  end if;
end;
$$;

revoke all on function public._psv5_require_active_platform_admin(uuid) from public, anon, authenticated;

create or replace function public._apsr271_can_reply_request(
  p_company_id uuid,
  p_created_by uuid,
  p_ctx jsonb
)
returns boolean
language sql
immutable
as $$
  -- Fail closed: NULL context/ids/booleans never authorize. Reply = creator OR manage; members denied.
  select
    p_ctx is not null
    and p_company_id is not null
    and p_created_by is not null
    and nullif(p_ctx->>'company_id', '')::uuid is not distinct from p_company_id
    and nullif(p_ctx->>'user_id', '')::uuid is not null
    and (
      (p_ctx->>'can_manage')::boolean is true
      or nullif(p_ctx->>'user_id', '')::uuid is not distinct from p_created_by
    )
    and coalesce(nullif(p_ctx->>'organization_role', ''), '') is distinct from 'organization_member';
$$;

revoke all on function public._apsr271_can_reply_request(uuid, uuid, jsonb) from public, anon, authenticated;

create or replace function public._psv5_apply_status_transition(
  p_current text,
  p_event text
)
returns text
language plpgsql
immutable
as $$
declare
  v_cur text := lower(coalesce(p_current, ''));
  v_ev text := lower(coalesce(p_event, ''));
begin
  if v_cur in ('closed', 'archived') then
    raise exception 'case_closed';
  end if;

  if v_ev = 'customer_reply' then
    if v_cur in (
      'new', 'open', 'in_progress', 'in_review', 'waiting_for_customer',
      'waiting_for_aipify', 'reopened', 'resolved', 'waiting_internal'
    ) then
      return 'waiting_for_aipify';
    end if;
    raise exception 'invalid_status_transition';
  end if;

  if v_ev = 'admin_public_reply' then
    if v_cur in (
      'new', 'open', 'in_progress', 'in_review', 'waiting_for_aipify',
      'waiting_for_customer', 'reopened', 'waiting_internal'
    ) then
      return 'waiting_for_customer';
    end if;
    if v_cur = 'resolved' then
      return 'waiting_for_customer';
    end if;
    raise exception 'invalid_status_transition';
  end if;

  raise exception 'invalid_status_transition';
end;
$$;

revoke all on function public._psv5_apply_status_transition(text, text) from public, anon, authenticated;

create or replace function public._psv5_support_locale_for_user(p_user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_raw text;
  v_base text;
begin
  -- Recipient locale from users.preferred_locale. Aliases nb/nn → no. Unknown → en.
  -- UI may re-render via shared event_key registry; SQL stores event_key in metadata.
  select lower(nullif(btrim(u.preferred_locale), '')) into v_raw
  from public.users u
  where u.id = p_user_id;
  v_raw := coalesce(v_raw, 'en');
  v_base := split_part(v_raw, '-', 1);
  if v_base in ('nb', 'nn') then
    return 'no';
  end if;
  if v_base in ('en', 'no', 'sv', 'da', 'pl', 'uk', 'es') then
    return v_base;
  end if;
  return 'en';
end;
$$;

revoke all on function public._psv5_support_locale_for_user(uuid) from public, anon, authenticated;

create or replace function public._psv5_localized_support_public_reply_copy(p_locale text)
returns jsonb
language plpgsql
immutable
as $$
declare
  v_loc text := lower(coalesce(nullif(btrim(p_locale), ''), 'en'));
begin
  -- Locale already normalized by _psv5_support_locale_for_user (nb/nn→no). Unknown → en.
  if v_loc like 'no%' then
    return jsonb_build_object(
      'title', 'Nytt svar fra Aipify Support',
      'body', 'Åpne Kundeservice for å lese svaret.'
    );
  elsif v_loc like 'sv%' then
    return jsonb_build_object(
      'title', 'Nytt svar från Aipify Support',
      'body', 'Öppna Kundservice för att läsa svaret.'
    );
  elsif v_loc like 'da%' then
    return jsonb_build_object(
      'title', 'Nyt svar fra Aipify Support',
      'body', 'Åbn Kundeservice for at læse svaret.'
    );
  elsif v_loc like 'pl%' then
    return jsonb_build_object(
      'title', 'Nowa odpowiedź od Aipify Support',
      'body', 'Otwórz Obsługę klienta, aby przeczytać odpowiedź.'
    );
  elsif v_loc like 'uk%' then
    return jsonb_build_object(
      'title', 'Нова відповідь від Aipify Support',
      'body', 'Відкрийте Службу підтримки, щоб прочитати відповідь.'
    );
  elsif v_loc like 'es%' then
    return jsonb_build_object(
      'title', 'Nueva respuesta de Aipify Support',
      'body', 'Abre Atención al cliente para leer la respuesta.'
    );
  end if;
  return jsonb_build_object(
    'title', 'New reply from Aipify Support',
    'body', 'Open Customer Support to read the reply.'
  );
end;
$$;

revoke all on function public._psv5_localized_support_public_reply_copy(text) from public, anon, authenticated;

create or replace function public._psv5_resolve_creator_presence_tenant(
  p_ticket_company_id uuid,
  p_created_by uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_customer_id uuid;
begin
  -- Prefer organization membership of the ticket creator for this company (not arbitrary oldest customer).
  select count(*)::int into v_count
  from public.organization_users ou
  join public.customers c on c.id = ou.organization_id
  join public.companies co on co.id = c.company_id
  where ou.user_id = p_created_by
    and ou.status = 'active' is true
    and c.company_id = p_ticket_company_id
    and coalesce(co.is_platform, false) = false;

  if v_count = 1 then
    select c.id into v_customer_id
    from public.organization_users ou
    join public.customers c on c.id = ou.organization_id
    join public.companies co on co.id = c.company_id
    where ou.user_id = p_created_by
      and ou.status = 'active' is true
      and c.company_id = p_ticket_company_id
      and coalesce(co.is_platform, false) = false
    limit 1;
    return jsonb_build_object('ok', true, 'customer_id', v_customer_id, 'skip_reason', null);
  elsif v_count = 0 then
    return jsonb_build_object('ok', false, 'customer_id', null, 'skip_reason', 'no_creator_membership');
  else
    return jsonb_build_object('ok', false, 'customer_id', null, 'skip_reason', 'ambiguous_creator_membership');
  end if;
end;
$$;

revoke all on function public._psv5_resolve_creator_presence_tenant(uuid, uuid) from public, anon, authenticated;

create or replace function public._psv5_notify_platform_operators_customer_reply(
  p_ticket_id uuid,
  p_source_app_message_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_admin record;
  v_title text := 'New customer reply';
  v_body text := 'Open Platform Support to read the latest message.';
  v_ok boolean := false;
begin
  -- Trusted invocation only: message must belong to ticket and be customer_visible inbound.
  select exists (
    select 1
    from public.app_portal_support_request_messages am
    join public.app_portal_support_requests r on r.id = am.request_id
    where am.id = p_source_app_message_id
      and am.request_id = p_ticket_id
      and am.visibility = 'customer_visible'
      and am.author_role = 'customer'
      and public._psv5_ticket_in_platform_scope(p_ticket_id)
  ) into v_ok;

  if not v_ok then
    raise exception 'notify_message_ticket_mismatch';
  end if;

  for v_admin in
    select pa.auth_user_id
    from public.platform_admins pa
    where pa.role in ('super_admin', 'platform_support')
      and pa.status = 'active'
  loop
    if not exists (
      select 1
      from public.platform_support_operator_notifications n
      where n.recipient_auth_user_id = v_admin.auth_user_id
        and n.event_type = 'support_customer_reply'
        and n.source_app_message_id is not distinct from p_source_app_message_id
    ) then
      insert into public.platform_support_operator_notifications (
        recipient_auth_user_id, event_type, level, title, body, action_href,
        ticket_id, source_app_message_id, metadata
      ) values (
        v_admin.auth_user_id,
        'support_customer_reply',
        'important',
        v_title,
        v_body,
        '/platform/support?ticket=' || p_ticket_id::text,
        p_ticket_id,
        p_source_app_message_id,
        jsonb_build_object(
          'event_key', 'support_customer_reply',
          'ticket_id', p_ticket_id,
          'source_app_message_id', p_source_app_message_id,
          'email_status', 'not_sent',
          'params', jsonb_build_object('ticket_id', p_ticket_id)
        )
      );
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke all on function public._psv5_notify_platform_operators_customer_reply(uuid, uuid) from public, anon, authenticated;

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
  if not public._psv5_ticket_in_platform_scope(p_ticket_id) then
    raise exception 'not found';
  end if;

  if p_assignee_user_id is not null then
    perform public._psv5_require_active_platform_admin(p_assignee_user_id);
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
-- 4) Customer reply — idempotency key table + explicit mirror + operator notify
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
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing public.app_portal_support_reply_idempotency%rowtype;
  v_payload_hash text;
  v_next_status text;
  v_notify_count integer := 0;
begin
  if char_length(v_body) < 1 then
    raise exception 'empty_body';
  end if;

  if v_key is not null and (char_length(v_key) < 8 or char_length(v_key) > 128) then
    raise exception 'invalid_idempotency_key';
  end if;

  v_ctx := public._apsr271_access_context();
  v_user_id := (v_ctx->>'user_id')::uuid;
  if v_user_id is null then
    raise exception 'Support request access denied';
  end if;

  select * into v_r from public.app_portal_support_requests where id = p_id for update;
  if v_r.id is null then raise exception 'Support request not found'; end if;

  if not public._apsr271_can_reply_request(v_r.company_id, v_r.created_by, v_ctx) then
    raise exception 'Support request access denied';
  end if;

  if v_r.status in ('closed', 'archived') then
    raise exception 'case_closed';
  end if;

  v_payload_hash := encode(extensions.digest(convert_to(v_body, 'UTF8'), 'sha256'), 'hex');

  if v_key is not null then
    select * into v_existing
    from public.app_portal_support_reply_idempotency i
    where i.actor_user_id = v_user_id
      and i.request_id = p_id
      and i.idempotency_key = v_key;

    if found then
      if v_existing.payload_hash <> v_payload_hash then
        raise exception 'idempotency_payload_conflict';
      end if;
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'message_id', v_existing.message_id,
        'platform_message_id', v_existing.platform_message_id,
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
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status, source_app_message_id
  ) values (
    p_id, 'inbound', left(v_body, 20000), v_user_id, 'customer', 'inbox_persisted', v_msg_id
  ) returning id into v_plat_msg_id;

  v_next_status := public._psv5_apply_status_transition(v_r.status, 'customer_reply');
  update public.app_portal_support_requests
  set status = v_next_status,
      updated_at = now()
  where id = p_id;

  if v_key is not null then
    insert into public.app_portal_support_reply_idempotency (
      company_id, actor_user_id, request_id, idempotency_key, message_id, platform_message_id, payload_hash
    ) values (
      v_r.company_id, v_user_id, p_id, v_key, v_msg_id, v_plat_msg_id, v_payload_hash
    );
  end if;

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

  begin
    v_notify_count := public._psv5_notify_platform_operators_customer_reply(p_id, v_msg_id);
  exception when others then
    v_notify_count := 0;
    insert into public.platform_support_notify_delivery_diagnostics (
      ticket_id, source_app_message_id, channel, diagnostic_code, diagnostic_detail
    ) values (
      p_id, v_msg_id, 'operator_inbox', sqlstate, left(sqlerrm, 300)
    );
  end;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'message_id', v_msg_id,
    'platform_message_id', v_plat_msg_id,
    'email_status', 'not_sent',
    'operator_notify_count', v_notify_count,
    'status', v_next_status
  );
end;
$$;

revoke all on function public.reply_app_portal_support_request(uuid, text, text) from public, anon;
grant execute on function public.reply_app_portal_support_request(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) Timeline — latest page by default + cursor pagination RPC
-- ---------------------------------------------------------------------------
create or replace function public._psv5_support_timeline_page(
  p_ticket_id uuid,
  p_before timestamptz default null,
  p_before_id text default null,
  p_limit integer default 100
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  p_ticket public.app_portal_support_requests;
  v_limit integer := greatest(1, least(coalesce(p_limit, 100), 200));
  v_fetch integer;
  v_rows jsonb := '[]'::jsonb;
  v_has_more boolean := false;
  v_next_before timestamptz := null;
  v_next_before_id text := null;
begin
  if p_ticket_id is null then
    return jsonb_build_object(
      'entries', '[]'::jsonb,
      'has_more', false,
      'next_cursor', null,
      'limit', v_limit
    );
  end if;

  -- Authoritative ticket row only (never trust caller-supplied composite).
  select * into p_ticket
  from public.app_portal_support_requests r
  where r.id = p_ticket_id;

  if p_ticket.id is null then
    return jsonb_build_object(
      'entries', '[]'::jsonb,
      'has_more', false,
      'next_cursor', null,
      'limit', v_limit
    );
  end if;

  v_fetch := v_limit + 1;

  select coalesce(jsonb_agg(x.entry order by x.sort_at asc, x.sort_key asc), '[]'::jsonb)
  into v_rows
  from (
    select *
    from (
      select
        v.sort_at,
        v.sort_key,
        v.entry
      from (
        select
          p_ticket.created_at as sort_at,
          ('0-opening:' || p_ticket.id::text) as sort_key,
          jsonb_build_object(
            'id', p_ticket.id,
            'at', p_ticket.created_at,
            'created_at', p_ticket.created_at,
            'sort_key', ('0-opening:' || p_ticket.id::text),
            'event_type', 'inbound_message',
            'description', left(coalesce(p_ticket.description, p_ticket.title, ''), 500),
            'body_text', left(coalesce(p_ticket.description, p_ticket.title, ''), 20000),
            'direction', 'inbound',
            'delivery_status', 'inbox_persisted',
            'performed_by', p_ticket.created_by,
            'metadata', jsonb_build_object(
              'kind', 'opening_request',
              'direction', 'inbound',
              'author_role', 'customer',
              'delivery_status', 'inbox_persisted'
            )
          ) as entry
        where coalesce(nullif(btrim(p_ticket.description), ''), nullif(btrim(p_ticket.title), '')) is not null

        union all

        select
          m.created_at,
          ('1-msg:' || m.id::text),
          jsonb_build_object(
            'id', m.id,
            'at', m.created_at,
            'created_at', m.created_at,
            'sort_key', ('1-msg:' || m.id::text),
            'event_type', case
              when m.direction = 'internal_note' then 'internal_note'
              when m.direction = 'outbound' and coalesce(m.delivery_status, '') in ('draft', 'blocked_unconfigured')
                then 'external_reply_draft'
              when m.direction = 'outbound' then 'public_reply_sent'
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
              'source_app_message_id', m.source_app_message_id,
              'delivery_status', m.delivery_status,
              'direction', m.direction,
              'author_role', m.author_role
            )
          )
        from public.platform_support_ticket_messages m
        where m.ticket_id = p_ticket.id

        union all

        select
          am.created_at,
          ('2-app-legacy:' || am.id::text),
          jsonb_build_object(
            'id', am.id,
            'at', am.created_at,
            'created_at', am.created_at,
            'sort_key', ('2-app-legacy:' || am.id::text),
            'event_type', case
              when am.author_role in ('support', 'platform_agent', 'aipify') then 'public_reply_sent'
              else 'inbound_message'
            end,
            'description', left(coalesce(am.body, ''), 500),
            'body_text', left(coalesce(am.body, ''), 20000),
            'direction', case
              when am.author_role in ('support', 'platform_agent', 'aipify') then 'outbound'
              else 'inbound'
            end,
            'delivery_status', coalesce(nullif(am.email_status, 'not_sent'), 'inbox_persisted'),
            'performed_by', am.author_user_id,
            'metadata', jsonb_build_object(
              'kind', 'app_message_legacy',
              'message_id', am.id,
              'direction', case
                when am.author_role in ('support', 'platform_agent', 'aipify') then 'outbound'
                else 'inbound'
              end,
              'author_role', am.author_role,
              'visibility', am.visibility
            )
          )
        from public.app_portal_support_request_messages am
        where am.request_id = p_ticket.id
          and am.company_id = p_ticket.company_id
          and am.visibility = 'customer_visible'
          and not exists (
            select 1
            from public.platform_support_ticket_messages pm
            where pm.ticket_id = p_ticket.id
              and pm.source_app_message_id = am.id
          )

        union all

        select
          a.created_at,
          ('3-audit:' || a.id::text),
          jsonb_build_object(
            'id', a.id,
            'at', a.created_at,
            'created_at', a.created_at,
            'sort_key', ('3-audit:' || a.id::text),
            'event_type', a.event_type,
            'description', left(coalesce(a.description, ''), 500),
            'performed_by', a.performed_by,
            'metadata', coalesce(a.metadata, '{}'::jsonb) || jsonb_build_object('kind', 'admin_audit')
          )
        from public.platform_support_ticket_admin_audit a
        where a.ticket_id = p_ticket.id

        union all

        select
          l.created_at,
          ('4-app-audit:' || l.id::text),
          jsonb_build_object(
            'id', l.id,
            'at', l.created_at,
            'created_at', l.created_at,
            'sort_key', ('4-app-audit:' || l.id::text),
            'event_type', l.event_type,
            'description', left(coalesce(l.description, ''), 300),
            'performed_by', l.performed_by,
            'metadata', jsonb_build_object('kind', 'app_audit')
          )
        from public.app_portal_support_request_audit_logs l
        where l.request_id = p_ticket.id
          and l.company_id = p_ticket.company_id
      ) v
      where (
        p_before is null
        or v.sort_at < p_before
        or (v.sort_at = p_before and v.sort_key < coalesce(p_before_id, ''))
      )
      order by v.sort_at desc, v.sort_key desc
      limit v_fetch
    ) newest
  ) x;

  if jsonb_array_length(v_rows) > v_limit then
    v_has_more := true;
    -- Drop the oldest excess row (first element after chronological asc agg of desc-limited set)
    -- newest subquery returns newest-first then outer re-sorts asc; trim from the left (oldest).
    v_next_before := (v_rows->0->>'at')::timestamptz;
    v_next_before_id := coalesce(v_rows->0->>'sort_key', v_rows->0->>'id');
    v_rows := (
      select coalesce(jsonb_agg(e.elem order by ord), '[]'::jsonb)
      from jsonb_array_elements(v_rows) with ordinality as e(elem, ord)
      where e.ord > 1
    );
  end if;

  return jsonb_build_object(
    'entries', v_rows,
    'has_more', v_has_more,
    'next_cursor', case
      when v_has_more then jsonb_build_object('before', v_next_before, 'before_id', v_next_before_id)
      else null
    end,
    'limit', v_limit
  );
end;
$$;

revoke all on function public._psv5_support_timeline_page(uuid, timestamptz, text, integer) from public, anon, authenticated;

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
  v_page jsonb := '{}'::jsonb;
  v_timeline jsonb := '[]'::jsonb;
begin
  perform public._ppsf258_require_platform_access();

  if p_id is null or not public._psv5_ticket_in_platform_scope(p_id) then
    return jsonb_build_object(
      'ok', false,
      'found', false,
      'source', 'app_portal_support_requests',
      'error', 'not_found'
    );
  end if;

  select r.* into v_row
  from public.app_portal_support_requests r
  where r.id = p_id;

  select c.name into v_company_name
  from public.companies c
  where c.id = v_row.company_id;

  v_page := public._psv5_support_timeline_page(p_id, null, null, 100);
  v_timeline := coalesce(v_page->'entries', '[]'::jsonb);

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'source', 'app_portal_support_requests',
    'privacy_note',
      'Platform Support detail. Timeline is latest page (limit 100). Use get_platform_app_portal_support_request_timeline for cursor pages.',
    'item', public._psstrv1_detail_item(v_row, v_company_name),
    'timeline', v_timeline,
    'timeline_page', jsonb_build_object(
      'limit', coalesce((v_page->>'limit')::int, 100),
      'has_more', coalesce((v_page->>'has_more')::boolean, false),
      'next_cursor', v_page->'next_cursor'
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    return jsonb_build_object(
      'ok', false,
      'found', false,
      'source', 'app_portal_support_requests',
      'error', 'internal_error',
      'diagnostic_code', sqlstate
    );
end;
$$;

revoke all on function public.get_platform_app_portal_support_request(uuid) from public, anon;
grant execute on function public.get_platform_app_portal_support_request(uuid) to authenticated;

create or replace function public.get_platform_app_portal_support_request_timeline(
  p_id uuid,
  p_before timestamptz default null,
  p_before_id text default null,
  p_limit integer default 100
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_page jsonb;
begin
  perform public._ppsf258_require_platform_access();
  if p_id is null or not public._psv5_ticket_in_platform_scope(p_id) then
    return jsonb_build_object('ok', false, 'found', false, 'error', 'not_found');
  end if;
  -- Fetch after authorization; helper reloads authoritative ticket by id.
  v_page := public._psv5_support_timeline_page(p_id, p_before, p_before_id, p_limit);
  return jsonb_build_object(
    'ok', true,
    'found', true,
    'timeline', coalesce(v_page->'entries', '[]'::jsonb),
    'page', jsonb_build_object(
      'before', p_before,
      'before_id', p_before_id,
      'limit', coalesce((v_page->>'limit')::int, greatest(1, least(coalesce(p_limit, 100), 200))),
      'has_more', coalesce((v_page->>'has_more')::boolean, false),
      'next_cursor', v_page->'next_cursor'
    )
  );
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_timeline(uuid, timestamptz, text, integer) from public, anon;
grant execute on function public.get_platform_app_portal_support_request_timeline(uuid, timestamptz, text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 6) Counts — critical = urgent|critical only; honest errors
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
  v_high integer := 0;
begin
  perform public._ppsf258_require_platform_access();

  select
    count(*)::integer,
    count(*) filter (where r.status in ('open', 'in_review', 'reopened'))::integer,
    count(*) filter (where r.status in ('waiting_for_customer', 'waiting_for_aipify'))::integer,
    count(*) filter (where r.status = 'waiting_for_aipify')::integer,
    count(*) filter (
      where r.status in ('open', 'in_review', 'reopened', 'waiting_for_aipify', 'in_progress', 'new')
    )::integer,
    count(*) filter (where r.status in ('resolved', 'closed', 'archived'))::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) in ('critical', 'urgent')
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer,
    count(*) filter (where r.status = 'in_progress')::integer,
    count(*) filter (
      where lower(coalesce(r.priority, '')) = 'high'
        and r.status not in ('resolved', 'closed', 'archived')
    )::integer
  into v_total, v_open, v_waiting, v_waiting_aipify, v_needs, v_resolved, v_critical, v_in_progress, v_high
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
      'Counts are APP ticket SoT only. critical=urgent|critical (not high). high reported separately.',
    'counts', jsonb_build_object(
      'total', v_total,
      'open', v_open,
      'waiting', v_waiting,
      'waiting_for_aipify', v_waiting_aipify,
      'needs_attention', v_needs,
      'resolved_or_closed', v_resolved,
      'critical', v_critical,
      'high', v_high,
      'in_progress', v_in_progress
    )
  );
exception
  when others then
    if sqlerrm = 'Platform portal access denied' then
      raise;
    end if;
    return jsonb_build_object(
      'ok', false,
      'source', 'app_portal_support_requests',
      'error', 'internal_error',
      'diagnostic_code', sqlstate
    );
end;
$$;

revoke all on function public.get_platform_app_portal_support_request_counts() from public, anon;
grant execute on function public.get_platform_app_portal_support_request_counts() to authenticated;

-- ---------------------------------------------------------------------------
-- 7) Public reply — signature compose, creator-tenant notify, idempotent fields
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
  v_existing_plat uuid;
  v_sig jsonb;
  v_sig_version integer := null;
  v_sig_text text := null;
  v_final_body text;
  v_next_status text;
  v_tenant jsonb;
  v_customer_id uuid := null;
  v_notification_id uuid := null;
  v_notify_skip_reason text := null;
  v_locale text := 'en';
  v_copy jsonb;
  v_payload_hash text;
  v_stored_hash text;
begin
  perform public._ppsf258_require_platform_access();

  if p_ticket_id is null or char_length(v_body) < 1 then
    raise exception 'invalid argument';
  end if;
  if v_key is not null and (char_length(v_key) < 8 or char_length(v_key) > 128) then
    raise exception 'invalid_idempotency_key';
  end if;
  if not public._psv5_ticket_in_platform_scope(p_ticket_id) then
    raise exception 'not found';
  end if;

  select * into v_ticket
  from public.app_portal_support_requests
  where id = p_ticket_id
  for update;

  if v_ticket.id is null then
    raise exception 'not found';
  end if;
  if v_ticket.status in ('closed', 'archived') then
    raise exception 'case_closed';
  end if;

  v_payload_hash := encode(
    extensions.digest(
      convert_to(
        v_body || '|' || coalesce(p_template_id, '') || '|' || coalesce(p_template_version::text, '') || '|' ||
        case when coalesce(p_include_signature, false) then '1' else '0' end,
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );

  if v_key is not null then
    select i.message_id, i.payload_hash, i.platform_message_id
      into v_existing, v_stored_hash, v_existing_plat
    from public.platform_support_public_reply_idempotency i
    where i.actor_user_id = v_uid
      and i.ticket_id = p_ticket_id
      and i.idempotency_key = v_key;
    if v_existing is not null then
      if v_stored_hash is not null and v_stored_hash <> v_payload_hash then
        raise exception 'idempotency_payload_conflict';
      end if;
      if v_existing_plat is null then
        select pm.id into v_existing_plat
        from public.platform_support_ticket_messages pm
        where pm.ticket_id = p_ticket_id
          and pm.source_app_message_id = v_existing
        limit 1;
      end if;
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'id', v_existing,
        'app_message_id', v_existing,
        'platform_message_id', v_existing_plat,
        'direction', 'outbound',
        'delivery_status', 'inbox_persisted',
        'email_status', 'not_sent'
      );
    end if;
  end if;

  v_final_body := v_body;
  if coalesce(p_include_signature, false) then
    v_sig := public.platform_support_get_active_signature();
    if coalesce((v_sig->>'found')::boolean, false) then
      v_sig_version := nullif(v_sig #>> '{signature,version}', '')::integer;
      v_sig_text := concat_ws(
        E'\n',
        '',
        '--',
        coalesce(v_sig #>> '{signature,agent_name_default}', ''),
        coalesce(v_sig #>> '{signature,agent_title_default}', ''),
        coalesce(v_sig #>> '{signature,company_name}', 'Aipify Group AS'),
        coalesce(v_sig #>> '{signature,support_email}', ''),
        coalesce(v_sig #>> '{signature,phone}', ''),
        coalesce(v_sig #>> '{signature,website_url}', '')
      );
      -- Compose once: only append if body does not already include signature marker.
      if position('Aipify Group AS' in v_final_body) = 0
         and position(E'\n--\n' in v_final_body) = 0 then
        v_final_body := left(v_final_body || E'\n' || v_sig_text, 5000);
      end if;
    end if;
  end if;

  insert into public.app_portal_support_request_messages (
    request_id, company_id, author_user_id, author_role, visibility, body, email_status
  ) values (
    v_ticket.id, v_ticket.company_id, v_uid, 'support', 'customer_visible', v_final_body, 'not_sent'
  ) returning id into v_app_msg_id;

  insert into public.platform_support_ticket_messages (
    ticket_id, direction, body_text, author_user_id, author_role, delivery_status,
    template_id, template_version, signature_version, source_app_message_id
  ) values (
    v_ticket.id, 'outbound', left(v_final_body, 20000), v_uid, 'platform_agent', 'inbox_persisted',
    nullif(btrim(coalesce(p_template_id, '')), ''), p_template_version, v_sig_version, v_app_msg_id
  ) returning id into v_plat_msg_id;

  v_next_status := public._psv5_apply_status_transition(v_ticket.status, 'admin_public_reply');
  update public.app_portal_support_requests
  set status = v_next_status,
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
      'include_signature', coalesce(p_include_signature, false),
      'signature_version', v_sig_version
    )
  );

  if v_key is not null then
    insert into public.platform_support_public_reply_idempotency (
      actor_user_id, ticket_id, idempotency_key, message_id, platform_message_id, payload_hash
    ) values (v_uid, v_ticket.id, v_key, v_app_msg_id, v_plat_msg_id, v_payload_hash)
    on conflict do nothing;
  end if;

  v_locale := coalesce(public._psv5_support_locale_for_user(v_ticket.created_by), 'en');
  v_copy := public._psv5_localized_support_public_reply_copy(v_locale);
  v_tenant := public._psv5_resolve_creator_presence_tenant(v_ticket.company_id, v_ticket.created_by);

  if (v_tenant->>'ok')::boolean is true then
    v_customer_id := nullif(v_tenant->>'customer_id', '')::uuid;
    begin
      v_notification_id := public.record_presence_notification(
        v_customer_id,
        'support_public_reply',
        'important',
        v_copy->>'title',
        v_copy->>'body',
        '["in_app"]'::jsonb,
        '[]'::jsonb,
        '/app/support/requests/' || v_ticket.id::text,
        jsonb_build_object(
          'event_key', 'support_public_reply',
          'ticket_id', v_ticket.id,
          'company_id', v_ticket.company_id,
          'app_message_id', v_app_msg_id,
          'platform_message_id', v_plat_msg_id,
          'source', 'platform_support_send_public_reply',
          'locale', v_locale,
          'email_status', 'not_sent',
          'params', jsonb_build_object('ticket_id', v_ticket.id)
        )
      );
    exception when others then
      v_notification_id := null;
      v_notify_skip_reason := 'notify_soft_fail';
      insert into public.platform_support_notify_delivery_diagnostics (
        ticket_id, source_app_message_id, channel, diagnostic_code, diagnostic_detail
      ) values (
        v_ticket.id, v_app_msg_id, 'presence', sqlstate, left(sqlerrm, 300)
      );
    end;
  else
    v_notify_skip_reason := coalesce(v_tenant->>'skip_reason', 'notify_skipped');
  end if;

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
    'notify_skip_reason', v_notify_skip_reason,
    'signature_version', v_sig_version,
    'status', v_next_status
  );
end;
$$;

revoke all on function public.platform_support_send_public_reply(uuid, text, text, text, integer, boolean) from public, anon;
grant execute on function public.platform_support_send_public_reply(uuid, text, text, text, integer, boolean) to authenticated;

-- Operator notification list (Platform UI)
create or replace function public.list_platform_support_operator_notifications(
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_items jsonb;
begin
  perform public._ppsf258_require_platform_access();
  select coalesce(jsonb_agg(row_to_json(n)::jsonb order by n.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select id, event_type, level, title, body, action_href, ticket_id, source_app_message_id,
           metadata, created_at, read_at, archived_at
    from public.platform_support_operator_notifications
    where recipient_auth_user_id = v_uid
      and archived_at is null
    order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) n;

  return jsonb_build_object('ok', true, 'items', v_items);
end;
$$;

revoke all on function public.list_platform_support_operator_notifications(integer) from public, anon;
grant execute on function public.list_platform_support_operator_notifications(integer) to authenticated;


-- Operator mark-read / unread (recipient-scoped)
create or replace function public.mark_platform_support_operator_notification_read(
  p_notification_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_updated integer := 0;
begin
  perform public._ppsf258_require_platform_access();
  if p_notification_id is null then
    raise exception 'invalid argument';
  end if;
  update public.platform_support_operator_notifications n
  set read_at = coalesce(n.read_at, timezone('utc', now()))
  where n.id = p_notification_id
    and n.recipient_auth_user_id = v_uid
    and n.archived_at is null;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'id', p_notification_id);
end;
$$;

revoke all on function public.mark_platform_support_operator_notification_read(uuid) from public, anon;
grant execute on function public.mark_platform_support_operator_notification_read(uuid) to authenticated;

create or replace function public.get_platform_support_operator_notification_unread_count()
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
  perform public._ppsf258_require_platform_access();
  select count(*)::int into v_count
  from public.platform_support_operator_notifications n
  where n.recipient_auth_user_id = v_uid
    and n.archived_at is null
    and n.read_at is null;
  return jsonb_build_object('ok', true, 'unread_count', v_count);
end;
$$;

revoke all on function public.get_platform_support_operator_notification_unread_count() from public, anon;
grant execute on function public.get_platform_support_operator_notification_unread_count() to authenticated;


-- ---------------------------------------------------------------------------
-- V7) Operator archive + new-ticket notify + reconcile retry
-- ---------------------------------------------------------------------------
create or replace function public.archive_platform_support_operator_notification(
  p_notification_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_updated integer := 0;
begin
  perform public._ppsf258_require_platform_access();
  if p_notification_id is null then
    raise exception 'invalid argument';
  end if;
  update public.platform_support_operator_notifications n
  set archived_at = coalesce(n.archived_at, timezone('utc', now())),
      read_at = coalesce(n.read_at, timezone('utc', now()))
  where n.id = p_notification_id
    and n.recipient_auth_user_id = v_uid;
  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'id', p_notification_id, 'archived', true);
end;
$$;

revoke all on function public.archive_platform_support_operator_notification(uuid) from public, anon;
grant execute on function public.archive_platform_support_operator_notification(uuid) to authenticated;

create or replace function public._psv5_notify_platform_operators_new_ticket(
  p_ticket_id uuid
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
  v_admin record;
  v_ok boolean := false;
begin
  select exists (
    select 1
    from public.app_portal_support_requests r
    where r.id = p_ticket_id
      and public._psv5_ticket_in_platform_scope(p_ticket_id)
  ) into v_ok;
  if not v_ok then
    raise exception 'notify_ticket_not_in_scope';
  end if;

  for v_admin in
    select pa.auth_user_id
    from public.platform_admins pa
    where pa.role in ('super_admin', 'platform_support')
      and pa.status = 'active'
  loop
    if not exists (
      select 1
      from public.platform_support_operator_notifications n
      where n.recipient_auth_user_id = v_admin.auth_user_id
        and n.event_type = 'support_new_ticket'
        and n.ticket_id = p_ticket_id
        and n.source_app_message_id is null
    ) then
      insert into public.platform_support_operator_notifications (
        recipient_auth_user_id, event_type, level, title, body, action_href,
        ticket_id, source_app_message_id, metadata
      ) values (
        v_admin.auth_user_id,
        'support_new_ticket',
        'important',
        'New support ticket',
        'Open Platform Support to review the new request.',
        '/platform/support?ticket=' || p_ticket_id::text,
        p_ticket_id,
        null,
        jsonb_build_object(
          'event_key', 'support_new_ticket',
          'ticket_id', p_ticket_id,
          'email_status', 'not_sent',
          'params', jsonb_build_object('ticket_id', p_ticket_id)
        )
      );
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke all on function public._psv5_notify_platform_operators_new_ticket(uuid) from public, anon, authenticated;

create or replace function public.create_app_portal_support_request(
  p_title text,
  p_description text default '',
  p_category text default 'general',
  p_priority text default 'medium',
  p_related_module text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ctx jsonb;
  v_company_id uuid;
  v_user_id uuid;
  v_id uuid;
  v_r public.app_portal_support_requests;
begin
  v_ctx := public._apsr271_access_context();
  v_company_id := (v_ctx->>'company_id')::uuid;
  v_user_id := (v_ctx->>'user_id')::uuid;
  if v_company_id is null or v_user_id is null then
    raise exception 'Support request access denied';
  end if;

  insert into public.app_portal_support_requests (
    company_id, title, description, category, priority, status, created_by, related_module
  ) values (
    v_company_id,
    left(trim(p_title), 200),
    left(coalesce(p_description, ''), 5000),
    coalesce(nullif(trim(p_category), ''), 'general'),
    coalesce(nullif(trim(p_priority), ''), 'medium'),
    'open',
    v_user_id,
    nullif(trim(p_related_module), '')
  ) returning id into v_id;

  perform public._apsr271_log_event(v_id, v_company_id, 'created', 'Support request created', v_user_id, jsonb_build_object('status', 'open'));

  -- Operator notify: AFTER INSERT trigger _psv8_trg_notify_new_support_ticket (all intake paths).
  select * into v_r from public.app_portal_support_requests where id = v_id;
  return jsonb_build_object(
    'created', true,
    'request', public._apsr271_request_row(v_r),
    'operator_notify_deferred_to_trigger', true,
    'email_status', 'not_sent'
  );
end;
$$;

revoke all on function public.create_app_portal_support_request(text, text, text, text, text) from public, anon;
grant execute on function public.create_app_portal_support_request(text, text, text, text, text) to authenticated;

-- Idempotent reconcile: retry failed operator/presence notifies recorded in diagnostics
create or replace function public.reconcile_platform_support_notify_diagnostics(
  p_limit integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 20), 50));
  v_row record;
  v_retried integer := 0;
  v_ok integer := 0;
  v_fail integer := 0;
  v_count integer;
begin
  perform public._ppsf258_require_platform_access();

  for v_row in
    select d.*
    from public.platform_support_notify_delivery_diagnostics d
    where d.diagnostic_code is not null
      and coalesce(d.diagnostic_detail, '') not like '%reconciled_ok%'
      and coalesce(d.diagnostic_detail, '') not like '%reconcile_skipped_presence%'
      and d.channel not like '%_retry'
    order by d.created_at asc
    limit v_limit
  loop
    v_retried := v_retried + 1;
    begin
      if v_row.channel in ('operator_inbox', 'operator_inbox_new_ticket') then
        if v_row.source_app_message_id is not null then
          v_count := public._psv5_notify_platform_operators_customer_reply(
            v_row.ticket_id, v_row.source_app_message_id
          );
        elsif v_row.ticket_id is not null then
          v_count := public._psv5_notify_platform_operators_new_ticket(v_row.ticket_id);
        else
          v_count := 0;
        end if;
        -- mark reconciled via insert marker (table has no metadata col) — use diagnostic_detail append
        update public.platform_support_notify_delivery_diagnostics
        set diagnostic_detail = left(coalesce(diagnostic_detail, '') || ' | reconciled_ok', 300)
        where id = v_row.id
          and diagnostic_detail not like '%reconciled_ok%';
        v_ok := v_ok + 1;
      else
        -- presence soft-fail: do not invent tenant; leave for operator review
        update public.platform_support_notify_delivery_diagnostics
        set diagnostic_detail = left(coalesce(diagnostic_detail, '') || ' | reconcile_skipped_presence', 300)
        where id = v_row.id
          and diagnostic_detail not like '%reconcile_skipped_presence%';
        v_fail := v_fail + 1;
      end if;
    exception when others then
      v_fail := v_fail + 1;
      insert into public.platform_support_notify_delivery_diagnostics (
        ticket_id, source_app_message_id, channel, diagnostic_code, diagnostic_detail
      ) values (
        v_row.ticket_id, v_row.source_app_message_id, v_row.channel || '_retry', sqlstate, left(sqlerrm, 300)
      );
    end;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'retried', v_retried,
    'succeeded', v_ok,
    'failed_or_skipped', v_fail
  );
end;
$$;

revoke all on function public.reconcile_platform_support_notify_diagnostics(integer) from public, anon;
grant execute on function public.reconcile_platform_support_notify_diagnostics(integer) to authenticated;

-- Enrich list with unread_count for shared bell projection
create or replace function public.list_platform_support_operator_notifications(
  p_limit integer default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_items jsonb;
  v_unread integer := 0;
begin
  perform public._ppsf258_require_platform_access();
  select count(*)::int into v_unread
  from public.platform_support_operator_notifications n
  where n.recipient_auth_user_id = v_uid
    and n.archived_at is null
    and n.read_at is null;

  select coalesce(jsonb_agg(row_to_json(n)::jsonb order by n.created_at desc), '[]'::jsonb)
  into v_items
  from (
    select id, event_type, level, title, body, action_href, ticket_id, source_app_message_id,
           metadata, created_at, read_at, archived_at
    from public.platform_support_operator_notifications
    where recipient_auth_user_id = v_uid
      and archived_at is null
    order by created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) n;

  return jsonb_build_object(
    'ok', true,
    'items', v_items,
    'unread_count', v_unread,
    'locale_note', 'Render title/body via metadata.event_key + shared locale registry; SQL stores English fallback only.'
  );
end;
$$;

revoke all on function public.list_platform_support_operator_notifications(integer) from public, anon;
grant execute on function public.list_platform_support_operator_notifications(integer) to authenticated;


-- ---------------------------------------------------------------------------
-- V8) Universal new-ticket notify — all intake inserters (APP/web/partner/manual)
-- ---------------------------------------------------------------------------
create or replace function public._psv8_trg_notify_new_support_ticket()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    if public._psv5_ticket_in_platform_scope(NEW.id) then
      perform public._psv5_notify_platform_operators_new_ticket(NEW.id);
    end if;
  exception when others then
    insert into public.platform_support_notify_delivery_diagnostics (
      ticket_id, source_app_message_id, channel, diagnostic_code, diagnostic_detail
    ) values (
      NEW.id, null, 'operator_inbox_new_ticket_trigger', sqlstate, left(sqlerrm, 300)
    );
  end;
  return NEW;
end;
$$;

revoke all on function public._psv8_trg_notify_new_support_ticket() from public, anon, authenticated;

drop trigger if exists trg_psv8_notify_new_support_ticket on public.app_portal_support_requests;
create trigger trg_psv8_notify_new_support_ticket
  after insert on public.app_portal_support_requests
  for each row
  execute function public._psv8_trg_notify_new_support_ticket();

-- ---------------------------------------------------------------------------
-- 8) Postflight markers (read-only selects inside transaction)
-- ---------------------------------------------------------------------------
select
  'PREPARED_ONLY_platform_support_core_security_final_closure_v8' as draft_marker,
  (select count(*) from public.app_portal_support_requests where assigned_support_owner_id is not null) as assigned_rows;

commit;
